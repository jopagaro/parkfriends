// Chapter 8 — The Park Under The Park.
// Maps: under_entry -> under_roots -> under_lostfound -> under_pond -> under_cut -> under_heart
// (then the epilogue in underground_parade.js: map `parade`).
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { register, ITEMS, SHOPS } from '../game/data/registry.js';
import './underground_parade.js';

import { P, hasProp, art, rootBench, shroom, crystal, stalag, rootProp, worklight, cone, thing, S, H, K, I, Q, PARK, ROOT, CLAIMS, LOOK, tunnel, rim, wallDecor, blackOn, blackOff, critter, villain, bossSpec } from './underground_kit.js';
const VICTOR = LOOK.victor;

// ---------------------------------------------------------------- items / shops
register(ITEMS, {
  under_righty: { name: 'Right Mitten', desc: 'A shy red mitten named Righty. He is looking for Lefty. He has been looking since 1987.', price: 0, kind: 'key' },
  under_string: { name: 'Kite String', desc: 'Four hundred feet of tangled kite string. Smells faintly of 1983.', price: 0, kind: 'key' },
  under_buttons: { name: 'Mr. Buttons', desc: 'A teddy bear, lost 1979. One eye is a button. The other eye is a different button. He would like to go home.', price: 0, kind: 'key' },
  under_glowcap: { name: 'Glowcap', desc: 'A cave mushroom that glows. Tastes like a night light. Restores 140 HP and 20 PP.', price: 90, kind: 'food', heal: 140, pp: 20, target: 'ally' },
  under_lostsandwich: { name: 'Lost Sandwich', desc: 'Dropped in 1996. Somehow fine. Do not think about it. Restores 220 HP.', price: 140, kind: 'food', heal: 220, target: 'ally' },
  under_frisbee: { name: 'Boomerang Frisbee', desc: 'Deals about 110 damage. Always comes back. That is its whole thing.', price: 160, kind: 'battle', dmg: 110, target: 'enemy', battleOnly: true },
  under_mitten: { name: 'Lonely Mitten', desc: 'DEF +8, GUTS +4. The last one left. Warm with patience.', price: 420, kind: 'charm', stats: { def: 8, guts: 4 } },
  under_scarf: { name: 'Grandma Scarf', desc: 'DEF +12, GUTS +2. Hand-knit, 1964, seven feet long. Still smells like a nice kitchen.', price: 560, kind: 'charm', stats: { def: 12, guts: 2 } },
});
register(SHOPS, {
  under_lostfound: {
    name: 'Lost & Found', greeting: 'Everything here was somebody\'s. Now it can be yours. For a small reclaiming fee.',
    items: ['under_glowcap', 'under_lostsandwich', 'under_frisbee', 'superballoon', 'gourmet', 'feast', 'pep', 'under_mitten', 'under_scarf', 'hard_hat', 'acorn_launcher', 'best_in_show', 'comet_yoyo', 'golden_kazoo', 'turbo_wax'],
  },
});

// ============================================================================
// under_entry — Survey Shaft, Bottom
// ============================================================================
defineMap('under_entry', {
  name: 'Survey Shaft — Bottom', w: 44, h: 34, music: 'underground', bg: 'underground', dark: 0.45, ground: T.VOID,
  build(m) {
    // terrain
    m.ellipse(T.CAVE, 22, 17, 15, 10);
    m.ellipse(T.CAVE, 10, 25, 6, 5);
    m.ellipse(T.CAVE, 33, 25, 5, 4);
    m.path(T.CAVE, [[34, 18], [43, 18]], 3);
    m.ellipse(T.SOIL, 22, 11, 7, 4);
    m.rect(T.CONCRETE, 19, 0, 6, 8);
    m.ellipse(T.MUD, 14, 20, 4, 2);
    m.path(T.GLOW, [[30, 19], [36, 18], [43, 18]], 1);
    m.ellipse(T.WATER, 31, 27, 1.6, 1); m.ellipse(T.MUD, 9, 27, 2, 1.2);
    rim(m, 11);

    // spawns / exits
    m.spawn('fromDrill', 22, 4, 'down');
    m.spawn('fromRoots', 41, 18, 'left');
    m.start(22, 4, 'down');
    m.warp(18, 0, 8, 1, 'construction', 'fromUnder');
    m.warp(43, 16, 1, 5, 'under_roots', 'fromEntry');

    // shaft landing: scaffolding, work lights, cones
    worklight(m, 18, 3); worklight(m, 26, 3); worklight(m, 17, 9); worklight(m, 27, 9);
    cone(m, 19, 9); cone(m, 25, 9); cone(m, 30, 14);
        thing(m, ['drill', 'rock'], 29, 12, function* (g) {
      yield g.say(null, 'Lumen\'s survey drill rig, lowered down the shaft in pieces. Its bit is snapped clean off. Stenciled on the side: LUMEN SURVEY BIT #4 — DO NOT HIT ANYTHING IMPORTANT.');
      yield g.say(K, 'Well. Somebody didn\'t read the side.');
    }, { size: 1.4 });
    thing(m, ['pipes', 'dirtpile', 'trashcan'], 15, 11, function* (g) {
      yield g.say(null, 'A Lumen supply crate. Inside: forty hard hats, one granola bar wrapper, and a motivational poster that says DIG DEEP.');
    });
    thing(m, ['sign'], 24, 9, function* (g) {
      yield g.say(null, 'LUMEN DEVELOPMENT CORP — SURVEY SHAFT 1. HARD HAT AREA. "Digging Into Tomorrow (Today)."');
      yield g.say(null, 'Someone has scratched underneath, very small: "the ground is making a noise. is that normal. —M"');
    });
    // Victor's private elevator
    thing(m, ['elevator', 'chainfence', 'fence'], 32, 9, function* (g) {
      if (!g.flag('ch8.excavator')) {
        yield g.say(null, 'A brass private elevator cage, bolted to the rock. A plaque: V. LUMEN — PERSONAL USE ONLY. The doors stand open.');
        yield g.say(null, 'Muddy wingtip prints lead out of it, east, toward the tunnels.');
        yield g.say(H, 'Wingtips. In a CAVE. That\'s the most villain thing I\'ve ever seen.');
        yield g.say(Q, 'He\'s going to the Heartroot. He\'s going to finish what the drill started.');
      } else {
        yield g.say(null, 'Victor Lumen\'s private elevator. The plaque now has a sticky note on it: "OUT OF ORDER (on purpose). —V."');
      }
    });
    // pay phone that somehow works
    m.phone(26, 16);
    m.trigger(23, 14, 6, 5, function* (g) { yield* payRing(g, 'under.ring1'); }, { when: s => !s.flag('under.ring1') && !!s.flag('under.mackMet') });
    thing(m, ['sign'], 27, 16, function* (g) {
      yield g.say(null, 'A tiny enamel sign: "PAY PHONE. Installed 1961. Disconnected 1974. Still works. Please do not ask it how."');
      yield g.say(I, 'I asked it how. It just hummed at me. I respect that.');
    });
    rootBench(m, 12, 17);
    m.check(12, 16, function* (g) {
      yield g.say(null, 'A root has grown into the exact shape of a park bench. It even has the little armrest in the middle that keeps you from lying down.');
      yield g.say(S, '...It learned the armrest, too.');
    });

    // cave dressing
    shroom(m, 9, 21, 0); shroom(m, 7, 26, 1); shroom(m, 13, 29, 2); shroom(m, 36, 24, 0); shroom(m, 28, 24, 3);
    shroom(m, 34, 12, 1, false); shroom(m, 10, 13, 2, false);
    crystal(m, 6, 24, 0); crystal(m, 37, 22, 1); crystal(m, 31, 23, 2, false);
    stalag(m, 9, 15); stalag(m, 11, 23); stalag(m, 15, 25, { size: 1.3 }); stalag(m, 29, 21); stalag(m, 35, 26); stalag(m, 25, 24);
    rootProp(m, 33, 15); rootProp(m, 10, 20);

    // secret: west alcove behind stalagmites
    m.present(6, 28, 'pep', 'under.p_entry1');
    m.present(35, 27, 'under_glowcap', 'under.p_entry2');

    // NPCs
    m.npc('mackenzie', 20, 13, {
      name: 'Mackenzie', look: { skin: 'd', hair: '#c89a5a', hairStyle: 'wild', hat: 'hardhat', hatColor: '#f2c230', shirt: '#e8742a', pants: '#3a4a6a', accent: '#f4f08a', accentStyle: 'vest' },
      dir: 'down',
      talk: function* (g) {
        if (!g.flag('under.mackMet')) {
          g.set('under.mackMet');
          yield g.say('Mackenzie', [
            'Oh thank goodness. People. Well, animals. Witnesses.',
            'I\'m Mackenzie. Survey Intern, Lumen Development. They sent me down here Tuesday to "measure the roots," and then the ladder guy went to lunch.',
            'That was nine days ago. I\'ve measured everything. My findings are: the roots are very long.',
          ]);
          const i = yield g.ask('Mackenzie looks like they haven\'t seen the sun in a while.', ['Are you okay?', 'Which way is the heart?']);
          if (i === 0) {
            yield g.say('Mackenzie', 'Honestly? Never better. Nobody\'s emailed me in nine days. The mushrooms are my friends now. That one\'s Deborah.');
            yield g.say(null, 'They point at a mushroom. It is glowing in a way that suggests it agrees.');
          } else {
            yield g.say('Mackenzie', 'East, through the tunnels. Follow the root that hums. Don\'t follow the ones that don\'t hum. Those just go to rooms full of rocks. I\'ve been to all of them.');
          }
          yield g.say('Mackenzie', 'Here. Corporate gave me these for "morale." I\'ve had nine. I can\'t feel my teeth.');
          yield g.give('energy');
          return;
        }
        if (g.flag('ch8.excavator')) {
          yield g.say('Mackenzie', 'The big machine noise stopped. Is that good? I\'ve decided that\'s good.');
          yield g.say('Mackenzie', 'I\'m going to write a report. Title: "Roots: They Were Here First." Mr. Lumen said he\'d read it. He said it like he meant it.');
          return;
        }
        if (ROOT(g.state)) {
          yield g.say('Mackenzie', 'Did the hum get louder? It got louder. I put that in my notes as "louder."');
          return;
        }
        const lines = [
          'Mr. Lumen came down the private elevator last night. Sat by the big root till dawn. Then they lowered the big machine down the shaft and he climbed right in. He said "Carry on, Brayden." Brayden is the OTHER intern. He gets all the names. I didn\'t correct him. You don\'t correct the guy with the elevator.',
          'If you put your ear on the right root, it goes hmmmm. Like a fridge that\'s thinking about you.',
          'I\'ve been eating trail mix from 1998 I found in the Lost & Found. It\'s fine. It\'s become a different food.',
        ];
        yield g.say('Mackenzie', lines[(g.state.flags['under.mackTalk'] = ((g.state.flags['under.mackTalk'] || 0) + 1)) % lines.length]);
      },
    });
    m.npc('dirk_mole', 9, 25, {
      name: 'Dirk', ...art('mole', 'worm'), dir: 'right',
      talk: function* (g) {
        if (g.flag('ch8.excavator')) {
          yield g.say('Dirk', 'Dirk Molesworth, Subterranean Realty. New listing: "Heartroot-adjacent, recently calmed, original 1893 water feature." It\'ll move fast.');
          return;
        }
        yield g.say('Dirk', [
          'Dirk Molesworth. Subterranean Realty. Card? It\'s a pebble. Everything\'s a pebble down here.',
          'Location, location, location. Down here it\'s all the same location. That\'s the beauty of it.',
        ]);
        const i = yield g.ask('Dirk leans in. "You folks looking to buy?"', ['Just looking', 'What\'s the market like?']);
        if (i === 1) yield g.say('Dirk', 'Down. Everything\'s down. Some fella up top keeps drilling holes in my listings. Lumen. Terrible neighbor. Never once brought a casserole.');
        else yield g.say('Dirk', 'Take your time. Nobody down here is in a hurry. Except the worms. The worms are always late for something.');
      },
    });
    m.npc('linda_worm', 33, 25, {
      name: 'Linda', ...art('earthworm', 'worm'), dir: 'left', wander: 2,
      talk: function* (g) {
        yield g.say('Linda', 'I\'ve been tunneling for four years and I\'ve never once seen where I\'m going.');
        yield g.say('Linda', 'That\'s not a metaphor. I just don\'t have eyes. It\'s been very freeing.');
        if (!g.flag('ch8.excavator')) yield g.say('Linda', 'Lately the dirt\'s been tense. You can feel it in your whole... me. It\'s all one part, with me.');
        else yield g.say('Linda', 'The dirt\'s relaxed now. Dirt should be relaxed. That\'s the whole point of dirt.');
      },
    });

    // Chief Ranger Thorne, waiting at the bottom of the ladder (boss; docs/STORY.md "The Bellwether Heights deal")
    const thorneHere = s => !!s.flag('ch7.done') && !s.flag('boss.thorne');
    m.npc('thorne', 22, 8, {
      name: 'Chief Ranger Thorne', ...villain('chief_thorne', LOOK.thorne, 'thorne'), dir: 'up', when: thorneHere,
      talk: function* (g) { yield* thorneScene(g); },
    });
    m.trigger(19, 6, 6, 1, function* (g) { yield* thorneScene(g); }, { when: thorneHere });
    P(m, ['closed_notice', 'sign'], 26, 11);
    m.check(26, 11, function* (g) {
      yield g.say(null, 'An official red-and-white notice: SHAFT CLOSED FOR SAFETY REVIEW. BY ORDER OF CHIEF RANGER THORNE. The review date is next month. The notice is dated last month.');
    });
    for (const [x, y, f] of [[21, 11, 0], [25, 13, 1], [13, 18, 0]]) P(m, ['korvac_bag'], x, y, { flip: !!f, solid: false });
    m.check(25, 13, function* (g) {
      yield g.say(null, 'An empty bag of Korvac Krisps. "FREE SAMPLE! Just Go Along With It." Somebody down here has been snacking.');
      yield g.say(I, 'Don\'t eat those. Nobody eat those. I\'ve seen what they do. They make you say "sounds good."');
    });

    // party remarks on the way in
    m.trigger(17, 14, 10, 1, function* (g) {
      yield g.say(Q, 'This is where it came through. I was right up there, watching.');
      yield g.say(Q, 'It didn\'t sound like a machine. It sounded like the whole park went "oh."');
      yield g.say(H, 'Quack. We\'re here now. All of us. Nobody\'s touching that root again.');
      yield g.say(I, 'Nobody\'s touching it. I\'ve decided. I\'m a business partner, I\'m allowed to decide things.');
    }, { once: 'under.entryTalk' });

    // the drill came through here: lost things shaken loose from the Lost & Found
    P(m, ['lostpile', 'rock'], 7, 20, { seed: 3, size: 0.7 });
    thing(m, ['root', 'stump'], 14, 7, function* (g) {
      yield g.say(null, 'A root as thick as a car, bulging through the wall. Where the drill went past it, the bark is scraped raw and pale.');
      yield g.say(Q, '...It\'s still shaking a little.');
      yield g.say(S, '...Us too.');
    }, { w: 3, seed: 4 });
    // the chute: ladder, rubble, dropped gear
    P(m, ['ladder'], 21, 2, { solid: false }); P(m, ['scaffold'], 24, 2);
    P(m, ['dirtpile', 'pebbles'], 20, 6, { solid: false }); P(m, ['pebbles'], 23, 5, { seed: 2, solid: false });
    P(m, ['conestack', 'cone'], 25, 7); P(m, ['cone'], 18, 11, { dy: 2 });
    P(m, ['bucket'], 19, 7, { solid: false });
    m.check(19, 7, function* (g) { yield g.say(null, 'A dropped hard hat, upside down, being used as a bucket by somebody. Inside: three pebbles and a note that says "MINE. —LINDA."'); });
    // centre of the cavern: rock cluster, crystal pair, a couple of cave critters
    P(m, ['rock'], 24, 19, { dark: true, size: 1.1 }); P(m, ['rock'], 26, 20, { dark: true, size: 0.7 }); P(m, ['pebbles'], 25, 21, { seed: 5, solid: false });
    crystal(m, 18, 21, 1); crystal(m, 19, 22, 2, false);
    P(m, ['puddle'], 22, 23, { size: 1, solid: false });
    critter(m, 'bat_entry', 27, 21, 'bat', 'Bat', ['Squeak. (I\'ve been hanging upside down in this cave for six years. Your whole party is upside down. I\'m just saying.)']);
    critter(m, 'mouse_entry', 16, 23, 'mouse', 'Cave Mouse', (g) => g.flag('ch8.excavator') ? 'The rumbling stopped. First quiet morning since Tuesday. I didn\'t know what to do with it. I just lay there. I think that was sleep.' : 'Every time the drill goes, all my cheese falls off the shelf. I don\'t have a shelf. It\'s a metaphor. I do have cheese.', { wander: 2 });
    wallDecor(m, 12, 0.18);

    m.onEnter(function* (g) {
      if (g.flag('ch7.done') && !g.flag('ch8.started')) {
        g.set('ch8.started');
        yield g.wait(0.4);
        yield g.chapter(8, 'The Park Under The Park');
        yield g.say(null, 'The service ladder goes down forty feet and stops, in a room nobody was supposed to find.');
        yield g.say(null, 'It is warm. It smells like rain and old pennies. Somewhere far off, something is humming.');
        if (g.has('rootphone')) {
          g.sfx && g.sfx('hum');
          yield g.say(null, 'The Rootphone buzzes in Shelly\'s shell.');
          yield g.say(PARK, '...ow. ...he is coming down. ...he is bringing the big one.');
        }
        yield g.say(S, 'Then we go... faster than usual.');
        yield g.say(K, 'Shelly, your "faster than usual" is my "standing still." But I appreciate the energy.');
        if (!g.flag('boss.thorne')) yield g.objective('Somebody is waiting at the bottom of the ladder. With a clipboard.');
        else yield g.objective('Follow the root that hums. East, into the tunnels.');
      }
    });
  },
});

// ---------------------------------------------------------------- Chief Ranger Thorne (Ch8 opening boss)
const TH = 'Chief Ranger Thorne';
function* thorneScene(g) {
  if (g.flag('boss.thorne') || !g.flag('ch7.done')) return;
  yield g.say(null, 'At the bottom of the ladder, under a work light, somebody is waiting. Campaign hat. Mirrored aviators. A gold badge that says CHIEF. A clipboard, held like a shield.');
  yield g.say(TH, 'Chief Ranger Thorne. Bellwether Park Rangers. I\'ve been expecting you. I wrote it down.');
  if (g.flag('park.ch1.thorneSeen')) { yield g.say(S, '...We met. By the creek.'); yield g.say(TH, 'Did we. I don\'t look at wildlife. I file it.'); }
  yield g.say(TH, 'Safety Report 114-B. "One turtle, one squirrel, one hedgehog, one hamster, one duck. Unsupervised. Underground. In violation of every sign I have ever posted."');
  yield g.say(H, 'You wrote that BEFORE we got here?');
  yield g.say(TH, 'I write all my reports before I get anywhere. It saves time. Things tend to go the way the report says.');
  yield g.say(K, 'You\'re the one who closed the park. "For safety."');
  yield g.say(TH, 'I posted the notices. Somebody has to post the notices.');
  yield g.say(I, 'You kept me in a CAGE. In your DEN. Under your PLAQUES. Your dog watched me eat all night.');
  yield g.say(TH, 'Protective custody. You were evidence. Evidence doesn\'t get a wheel.');
  yield g.say(I, 'I HAD a wheel. It was the best part. I\'m still mad about everything else.');
  yield g.say(Q, '...The park is hurt. Down there. Please let us by.');
  yield g.say(TH, 'The park is closed for safety review. The review is finished. It says you\'re the hazard. Back up the ladder, and nobody gets written up.');
  yield g.say(S, '...No.');
  yield g.say(TH, 'Noted.');
  yield g.say(null, 'He clicks his pen. It is the most threatening pen click anyone has ever heard.');
  const r = yield g.battle(bossSpec('chief_thorne', 'dale'), { canRun: false, music: 'boss' });
  if (r !== 'win') return;
  yield g.say(null, 'Chief Ranger Thorne sits down on an upturned bucket. His aviators are crooked. His clipboard slides off his knee.');
  yield g.say(TH, '...You know what\'s funny. Eleven years I\'ve been Chief Ranger of Bellwether Park.');
  yield g.say(TH, 'I haven\'t looked at the actual park in eleven years. I drive in, I staple, I drive out. The park\'s mostly forms, from the office.');
  yield g.say(H, 'There\'s a POND. With DUCKS. And an oak, and benches, and a fountain that keeps cracking but it\'s FINE!');
  yield g.say(TH, '...They offered me "Director of Green Amenities" at Bellwether Heights. It\'s one rooftop planter.');
  yield g.say(K, 'You sold a whole park for one planter?');
  yield g.say(TH, '...It sounds worse when a hedgehog says it.');
  yield g.say(null, 'Thorne picks up the clipboard, writes something at the bottom of Safety Report 114-B, and leaves it on the bucket. Then he climbs the ladder. Slowly. Up toward the park.');
  yield g.fade('out', 0.4);
  g.set('boss.thorne');
  yield g.fade('in', 0.4);
  yield g.say(null, 'At the bottom of the report, in shaky pen: "REVISED FINDINGS: Have not looked at the park in eleven years. Should go and look."');
  yield g.say(Q, '...He\'ll like it. Everybody does, once they look.');
  yield g.say(K, 'Everybody sit on that root bench by the west wall before we go one step further. That\'s not a suggestion. That\'s a hedgehog\'s orders.');
  yield g.objective('Follow the root that hums. East, into the tunnels.');
}

// ============================================================================
// under_roots — The Root Tunnels ("follow the root that hums")
// ============================================================================
defineMap('under_roots', {
  name: 'The Root Tunnels', w: 72, h: 48, music: 'underground', bg: 'underground', dark: 0.55, ground: T.VOID,
  build(m) {
    // junction rooms
    m.ellipse(T.CAVE, 16, 24, 4, 4);
    m.ellipse(T.CAVE, 32, 24, 6, 5);
    m.ellipse(T.CAVE, 50, 12, 4, 4);
    m.ellipse(T.CAVE, 62, 30, 4, 4);
    // wrong turns (dead-end grottos)
    tunnel(m, T.CAVE, [[16, 22], [17, 16], [15, 12], [11, 8]], 3, 1); m.ellipse(T.CAVE, 8, 7, 5, 4);
    tunnel(m, T.CAVE, [[16, 26], [15, 31], [17, 36], [11, 40]], 3, 2); m.ellipse(T.CAVE, 9, 41, 5, 4);
    tunnel(m, T.CAVE, [[32, 29], [31, 34], [33, 37], [40, 40]], 3, 3); m.ellipse(T.CAVE, 43, 40, 5, 4);
    tunnel(m, T.CAVE, [[54, 12], [58, 10], [62, 10]], 3, 4); m.ellipse(T.CAVE, 65, 9, 5, 4);
    // entry + exit
    tunnel(m, T.CAVE, [[0, 24], [6, 23], [14, 24]], 3, 5);
    tunnel(m, T.CAVE, [[64, 30], [68, 30], [71, 30]], 3, 6);
    // the humming route (cave floor with a glowing vein down the middle)
    tunnel(m, T.CAVE, [[18, 24], [24, 25], [30, 24]], 3, 7);
    tunnel(m, T.CAVE, [[32, 21], [33, 16], [32, 12], [40, 13], [48, 12]], 3, 8);
    tunnel(m, T.CAVE, [[50, 15], [49, 22], [50, 30], [55, 31], [60, 30]], 3, 9);
    m.path(T.GLOW, [[18, 24], [24, 25], [30, 24]], 1);
    m.ellipse(T.GLOW, 32, 24, 2, 1.5);
    m.path(T.GLOW, [[32, 21], [33, 16], [32, 12], [40, 13], [48, 12]], 1);
    m.path(T.GLOW, [[50, 15], [49, 22], [50, 30], [55, 31], [60, 30]], 1);
    // decor terrain
    m.ellipse(T.MUD, 9, 42, 3, 2); m.ellipse(T.SOIL, 43, 41, 3, 2); m.ellipse(T.MUD, 65, 10, 2, 1);
    m.ellipse(T.WATER, 41, 42, 1.5, 1); m.ellipse(T.WATER, 6, 9, 1.2, 0.9);
    rim(m, 2);

    m.spawn('fromEntry', 2, 24, 'right');
    m.spawn('fromLostFound', 68, 30, 'left');
    m.start(2, 24, 'right');
    m.warp(0, 22, 1, 5, 'under_entry', 'fromRoots');
    const knot = m.warp(71, 28, 1, 5, 'under_lostfound', 'fromRoots');
    knot.when = s => !!s.flag('under.knotOpen');
    knot.blocked = function* (g) {
      yield* knotScene(g);
    };
    // the Root Knot (visual): vanishes once opened
    const shut = { when: s => !s.flag('under.knotOpen') };
    for (const y of [28, 29, 30, 31, 32]) P(m, ['root', 'stump'], 69, y, { ...shut, solid: false, w: 2, seed: y });
    m.check(70, 28, function* (g) { if (!g.flag('under.knotOpen')) yield* knotScene(g); }, { h: 5, when: s => !s.flag('under.knotOpen') });
    // the glowing root-knot charm waits here if the bag was full when the knot opened
    m.check(70, 28, function* (g) {
      yield g.say(null, 'The little knot of glowing root is still lying where it fell, humming to itself.');
      if (yield g.give('root_charm')) g.set('under.gotCharm');
    }, { h: 5, when: s => !!s.flag('under.knotOpen') && !s.flag('under.gotCharm') });

    // humming roots at each tunnel mouth: [wall x, wall y, flag|null, text]
    const mouths = [
      [18, 19, null, ['Shelly puts her ear to the root.', 'Nothing. This root is just a root. It is thinking about nothing at all. Must be nice.']],
      [18, 29, null, ['Shelly puts her ear to the root.', 'A faint scratching. That\'s not humming. That\'s something chewing.']],
      [21, 22, 'under.humA', ['Shelly puts her ear to the root.', 'Hmmmmmmm. A low, steady hum. Mackenzie was right. It\'s a fridge thinking about you.']],
      [34, 18, 'under.humB', ['Shelly puts her ear to the root.', 'Hmmmmmmmmm. Warmer this time. It goes up a little at the end, like a question.']],
      [34, 30, null, ['Shelly puts her ear to the root.', 'Silence. Then, very faintly, someone else\'s radio. It\'s smooth jazz. It\'s always smooth jazz down here.']],
      [55, 10, null, ['Shelly puts her ear to the root.', 'A hum! ...no. A buzz. That\'s a different thing. That\'s wings. Something is lost down there.']],
      [52, 17, 'under.humC', ['Shelly puts her ear to the root.', 'HMMMMMMMMMMM. The whole tunnel hums with it. The glow on the floor brightens, just for a second.']],
    ];
    for (const [x, y, flag, text] of mouths) {
      rootProp(m, x, y, { w: 2, seed: x + y, solid: false, dy: -2 });
      m.check(x, y, function* (g) {
        yield g.say(null, text);
        if (flag) {
          if (!g.flag(flag)) {
            g.set(flag);
            if (g.has('rootphone')) yield g.say(PARK, ['...this way.', '...this way, please.', '...almost.'][['under.humA', 'under.humB', 'under.humC'].indexOf(flag)]);
            const n = ['under.humA', 'under.humB', 'under.humC'].filter(f => g.flag(f)).length;
            if (n === 3) {
              yield g.say(Q, 'That\'s three. The roots are leading us. They WANT us to find the way.');
              yield g.objective('The humming roots all point east. Find the end of the glowing tunnel.');
            } else yield g.objective(`Follow the root that hums. (${n} of 3 humming roots heard.)`);
          }
        } else if (!g.flag('under.wrongRoot')) {
          g.set('under.wrongRoot');
          yield g.say(H, 'Not that one. Listen for the HUM. Hums go places. Silence just goes to rock rooms.');
        }
      });
    }

    // junction B rest stop
    rootBench(m, 28, 22);
    shroom(m, 27, 26, 0); shroom(m, 37, 22, 1); shroom(m, 36, 26, 2);
    m.check(30, 20, function* (g) {
      yield g.say(null, 'Someone has carved into the root wall: "MACKENZIE WAS HERE. DAY 4. THE MUSHROOMS ARE NICE." And below: "DAY 7. THE MUSHROOMS ARE MY FAMILY."');
    });

    // dressing along tunnels
    const shrooms = [[13, 22], [19, 27], [24, 22], [26, 26], [30, 15], [34, 14], [40, 10], [44, 14], [48, 9], [52, 21], [48, 25], [52, 28], [56, 28], [60, 33], [64, 27], [5, 22], [8, 26]];
    shrooms.forEach(([x, y], k) => shroom(m, x, y, k, k % 2 === 0));
    const crys = [[5, 5], [11, 5], [8, 10], [61, 7], [68, 8], [66, 12], [40, 38], [46, 43]];
    crys.forEach(([x, y], k) => crystal(m, x, y, k, k % 2 === 0));
    const stals = [[14, 33], [17, 15], [6, 40], [12, 43], [29, 33], [33, 35], [43, 38], [45, 37], [47, 41], [58, 31], [63, 33], [61, 27], [53, 13], [47, 15], [3, 7], [10, 38]];
    stals.forEach(([x, y], k) => stalag(m, x, y, { size: 0.9 + (k % 3) * 0.2 }));

    // A-north grotto: crystal garden + the tangled kite string
    thing(m, ['root', 'stump'], 6, 4, function* (g) {
      if (g.flag('under.gotString') || g.flag('lf.kite')) {
        yield g.say(null, 'Roots. Just roots now. They look relieved.');
        return;
      }
      yield g.say(null, 'Four hundred feet of kite string is knotted through these roots like a cat got to it in 1983 and never stopped.');
      yield g.say(I, 'I can get it. I have small hands and no sense of when to quit.');
      yield g.say(null, 'Pip untangles the string. It takes eleven minutes. Nobody says anything.');
      if (!(yield g.give('under_string'))) { yield g.say(I, 'I\'ll leave it coiled up right here. Make some room and we\'ll grab it.'); return; }
      g.set('under.gotString');
      if (g.flag('lf.metSkye')) yield g.say(H, 'Skye! In the Lost & Found! This is Skye\'s string! Probably! Statistically!');
    });
    m.present(4, 8, 'sundae', 'under.p_roots1');

    // A-south grotto: Righty the mitten
    m.npc('righty', 10, 40, {
      name: 'Righty', ...art('mitten'), dir: 'left', when: s => !s.flag('under.gotRighty') && !s.flag('lf.mittens'),
      talk: function* (g) {
        yield g.say('Righty', 'Oh! Oh no. Hello. Don\'t look at me. I\'m hiding. I\'ve been hiding since 1987.');
        yield g.say('Righty', 'I fell off a kid named Dennis at the sledding hill. I rolled into a hole. I rolled into a bigger hole. Then I was here.');
        yield g.say('Righty', 'I had a partner. Lefty. We were a pair. Now I\'m just... a hand-shaped feeling.');
        const i = yield g.ask('Take Righty with you?', ['Come with us', 'Stay put']);
        if (i === 0) {
          yield g.say('Righty', '...okay. Okay. But if I see a dryer I\'m running.');
          if (!(yield g.give('under_righty'))) { yield g.say('Righty', '...Your bag is full. That\'s okay. I\'ll keep hiding right here. I\'m very good at it.'); return; }
          g.set('under.gotRighty');
          g.npc('righty').hide();
          if (g.flag('lf.metLefty')) yield g.say(H, 'Lefty is in the Lost & Found! Lefty is RIGHT there! This is the best day of my life! Steven, this is the best day of your life!');
        } else {
          yield g.say('Righty', 'Thank you. Hiding is all I know. I\'m very good at it. Ask anyone. Nobody\'s found me.');
        }
      },
    });
    m.enemy('glowworm', 7, 42, { wander: 2 });
    m.present(5, 39, 'under_glowcap', 'under.p_roots3');

    // B-south grotto: stalagmite garden + Argyle the sock
    m.npc('argyle', 44, 39, {
      name: 'Argyle', ...art('sock', 'mitten'), dir: 'left',
      talk: function* (g) {
        yield g.say('Argyle', 'I\'m a sock. I\'m from a dryer. Different department, really. We\'re not technically "lost." We\'re "taken."');
        yield g.say('Argyle', 'Nobody knows where the dryer sends us. Now you do. It\'s here. It\'s a cave. There\'s a lot of us.');
        if (!g.flag('ch8.excavator')) yield g.say('Argyle', 'Head on east to the Lost & Found if you want to be useful. Every claim they process, the whole cave feels a little lighter.');
        else yield g.say('Argyle', 'Feels lighter down here lately. Like somebody finally checked under the bed.');
      },
    });
    m.present(46, 42, 'feast', 'under.p_roots2');

    // C-east grotto: Hector the hummingbird (the decoy hum)
    m.npc('hector', 66, 9, {
      name: 'Hector', ...art('hummingbird', 'kite'), dir: 'left', wander: 1,
      talk: function* (g) {
        if (!g.flag('under.metHector')) {
          g.set('under.metHector');
          yield g.say('Hector', 'HELLO. Hector. Hummingbird. Followed a red flower into a drain in 2014. The red flower was a fire hydrant cap.');
          yield g.say('Hector', 'Been here ever since. People keep following my hum thinking I\'m the PARK. I\'m not the park. I\'m a guy.');
          yield g.say(K, 'You\'re a decoy.');
          yield g.say('Hector', 'I\'m a VIBE. Go back and take the south tunnel. The one that hums in a low, emotional way. I hum in a high, fun way.');
          yield g.give('juice');
          return;
        }
        yield g.say('Hector', 'South tunnel! Low hum! Emotional! Not me! I\'m fun!');
      },
    });
    m.present(69, 10, 'lucky_dice', 'under.p_roots4');

    // wandering enemies (Lv 24-26)
    m.spawns([{ x: 9, y: 6, w: 3, h: 4 }, { x: 14, y: 30, w: 4, h: 6 }, { x: 30, y: 33, w: 5, h: 6 }, { x: 40, y: 10, w: 8, h: 4 }, { x: 49, y: 18, w: 3, h: 10 }, { x: 60, y: 6, w: 8, h: 6 }],
      [['tendril', 3], ['glowworm', 3], ['worm', 2], ['mitten', 1]], 6);
    m.enemy('tendril', 38, 12, { wander: 3 });
    m.enemy('worm', 50, 24, { wander: 3 });

    // cave life in every chamber
    critter(m, 'bat_roots', 9, 7, 'bat', 'Doris', ['Squeak. Doris. Bat. I hang here. The string-tangle roots are my bedroom. Please keep it down, I work nights.', 'Squeak. (If you\'re looking for the HUM, that\'s not it. That\'s my roommate snoring. His name is Gerald. Not that Gerald. We get that a lot.)'], { wander: 0 });
    critter(m, 'worm_roots', 13, 22, 'worm', 'Wesley', (g) => g.flag('under.knotOpen') ? 'The big knot opened? Huh. I\'ve been trying to get through there since Tuesday. I just went around. Through the dirt. Like a worm.' : 'You\'re choosing a tunnel? I never choose. I just eat forward. Whatever\'s in front of me, that\'s my tunnel.', { wander: 2 });
    critter(m, 'mouse_roots', 7, 43, 'mouse', 'Pip-Squeak', ['Are you the Pip? THE Pip? From the news? I\'m your biggest fan. I\'m also your smallest fan. I\'m a mouse.'], { after: function* (g) { yield g.say(I, 'I have fans. Underground. I\'m big in caves.'); } });
    critter(m, 'snail_roots', 41, 38, 'snail', 'Sheldon', ['Snail. Sheldon. Been crossing this cave since 2009. Halfway now. Don\'t rush me.'], { after: function* (g) { yield g.say(S, '...Take your time.'); yield g.say('Sheldon', 'Finally. Somebody gets it.'); } });
    critter(m, 'owl_roots', 63, 11, 'owl', 'Owl', ['Hoo. That hummingbird keeps telling everyone he\'s a "vibe." I\'ve been an owl for thirty years. I have never once been a vibe. I\'ve been a presence.']);
    // hub landmark: an old lantern post with a sign
    P(m, ['lamp'], 29, 21, { lit: true });
    thing(m, ['sign'], 30, 21, function* (g) {
      yield g.say(null, 'An old park sign, somehow down here: "TRAILS → (HUMS)    ← (DOESN\'T)". Underneath, in Mackenzie\'s handwriting: "true".');
    });
    for (const [x, y, k] of [[11, 24, 0], [23, 26, 1], [45, 12, 2], [52, 25, 3], [58, 29, 4]]) P(m, ['mitten', 'papers', 'trash', 'skateboard', 'bucket'][k], x, y, { color: '#e84a52', seed: k, solid: false });
    wallDecor(m, 3, 0.2);

    m.onEnter(function* (g) {
      if (!g.flag('under.rootsIntro')) {
        g.set('under.rootsIntro');
        yield g.say(H, 'Three tunnels. Okay. Classic. Classic three-tunnel situation.');
        yield g.say(S, 'Listen to the roots... at the tunnel mouths. Follow the one that hums.');
        yield g.say(I, 'Or we pick one at random. That\'s what I do. It\'s gotten me into nine cages.');
      }
    });
  },
});

// the pay phones down here ring once per hub; nobody's there... until the third one
function* payRing(g, key) {
  if (g.flag(key)) return;
  g.set(key);
  const n = (g.flag('under.rings') || 0) + 1;
  g.set('under.rings', n);
  g.sfx && g.sfx('phone');
  yield g.say(null, 'RRRING. The pay phone is ringing.');
  if (n < 3) {
    yield g.say(null, 'Shelly picks up. Nobody is there. Just a faint hum on the line, and then the dial tone.');
    if (n === 2) yield g.say(K, 'Same as last time. Somebody down here really wants to talk and really doesn\'t want to.');
    return;
  }
  yield g.say(null, 'Shelly picks up. A long pause. Then an old, slow voice:');
  yield g.say('Voice', '...is this the Hendersons?');
  yield g.say(S, '...Yes.');
  yield g.say('Voice', 'Tell her Morris says hi.');
  yield g.say(null, 'Click.');
  yield g.say(H, 'Who\'s Morris?! Who are the Hendersons?!');
  yield g.say(S, '...Family.');
}

function* knotScene(g) {
  if (!ROOT(g.state)) {
    yield g.say(null, 'A knot of roots has clenched shut across the tunnel like a fist. It is trembling slightly.');
    yield g.say(Q, 'It\'s scared. It thinks we\'re the drill.');
    yield g.say(I, 'Or. Hear me out. We chew through it.');
    yield g.say(H, 'We are NOT chewing the Heartroot\'s extended family, Pip.');
    const n = ['under.humA', 'under.humB', 'under.humC'].filter(f => g.flag(f)).length;
    yield g.say(S, n ? `We\'ve heard ${n} humming roots. There are more... back the way we came.` : 'The roots back there were humming. We should listen to them first.');
    yield g.objective(`Listen to the humming roots at the tunnel mouths. (${n} of 3)`);
    return;
  }
  yield g.say(null, 'A knot of roots has clenched shut across the tunnel. Shelly walks up to it slowly. Which is the only way Shelly walks up to anything.');
  yield g.say(S, 'We heard you. All three times.');
  yield g.wait(0.6);
  g.sfx && g.sfx('hum');
  yield g.shake(0.4);
  yield g.say(null, 'The knot shivers... and loosens, one root at a time, like someone unclenching a hand they forgot was clenched.');
  g.set('under.knotOpen');
  yield g.say(null, 'Something small drops out of the loosened knot and rolls to Shelly\'s feet: a little knot of glowing root.');
  if (yield g.give('root_charm')) g.set('under.gotCharm');
  if (g.has('rootphone')) yield g.say(PARK, '...oh. you\'re not the drill. ...sorry. go on through.');
  yield g.say(K, 'It apologized. The park apologized to US. I\'m going to need a minute.');
  yield g.objective('Head east through the open tunnel.');
}

// ============================================================================
// under_lostfound — The Lost & Found
// ============================================================================
function* checkClaims(g) {
  const n = CLAIMS(g.state);
  if (n >= 3 && !g.flag('under.kites')) {
    g.set('under.kites');
    yield g.wait(0.3);
    yield g.say(null, 'A rustle runs through the whole cavern. Somewhere a bell dings — the little bell on the Lost & Found counter.');
    yield g.say('Mitts', 'CLAIMS PROCESSED: THREE. That\'s three more than we\'ve processed since 1961. Everybody! Everybody, look sharp!');
    yield g.say('Skye', 'The kites have voted. Unanimously, which never happens, because kites argue about wind.');
    yield g.say('Skye', 'We\'ll carry you over the Underground Pond. Meet us at the dock on the west shore. East tunnel, then keep going.');
    yield g.objective('Meet the kites at the Underground Pond dock (east of the Lost & Found).');
  } else if (n < 3) {
    yield g.objective(`Help the Lost & Found: reunite lost things with their owners. (${n} of 3 claims)`);
  }
}

defineMap('under_lostfound', {
  name: 'The Lost & Found', w: 60, h: 44, music: 'mystery', ambient: 'underground', bg: 'underground', dark: 0.35, ground: T.VOID,
  build(m) {
    m.ellipse(T.CAVE, 30, 22, 22, 16);
    m.path(T.CAVE, [[0, 22], [10, 22]], 3);
    m.path(T.CAVE, [[50, 24], [59, 24]], 3);
    m.path(T.CAVE, [[14, 12], [8, 6]], 3); m.ellipse(T.CAVE, 7, 5, 5, 3);          // NW alcove
    m.path(T.CAVE, [[44, 34], [50, 39]], 3); m.ellipse(T.CAVE, 51, 39, 6, 3);       // SE alcove
    m.rect(T.WOOD, 22, 8, 16, 8);                                                  // the claims office floor
    P(m, ['rug'], 15, 31, { w: 6, h: 3, color: '#c85a7a', solid: false });            // rug of lost scarves
    m.ellipse(T.SAND, 30, 33, 4, 2);                                               // sandbox sand, lost by the bucket
    m.path(T.GLOW, [[10, 22], [22, 22], [30, 18]], 1);
    m.ellipse(T.WATER, 45, 33, 1.6, 1.1);
    rim(m, 21);

    m.spawn('fromRoots', 2, 22, 'right');
    m.spawn('fromPond', 57, 24, 'left');
    m.start(2, 22, 'right');
    m.warp(0, 20, 1, 5, 'under_roots', 'fromLostFound');
    m.warp(59, 22, 1, 5, 'under_pond', 'fromLostFound');

    // the office: counter, shelves, sign, bell
    for (let x = 22; x <= 35; x += 3) P(m, ['shelf', 'bookshelf', 'fence'], x, 8, { w: 3, seed: x });
    P(m, ['counter', 'desk', 'picnic'], 28, 13, { w: 5, color: '#8a5a3a' });
    thing(m, ['sign', 'noticeboard'], 25, 14, function* (g) {
      yield g.say(null, 'LOST & FOUND — BELLWETHER PARK DEPT. (SUBTERRANEAN ANNEX). Est. 1961. "If You Lost It, We Have It. If You Found It, Keep Looking."');
    });
    thing(m, ['noticeboard', 'sign'], 35, 14, function* (g) {
      const n = CLAIMS(g.state);
      yield g.say(null, `CLAIMS BOARD. Claims processed since 1961: ${n}. Items awaiting owner: 4,118,206. Mittens (left): 211,003. Mittens (right): 1.`);
      yield g.say(null, 'Below, in crayon: "PLEASE COME BACK."');
    });
    function* garyScene(g) {
      g.set('lf.gary');
      yield g.say(null, 'On the claims shelf: a bin labeled ACORNS (VARIOUS). There are about nine thousand of them.');
      yield g.say(H, '...');
      yield g.say(H, 'GARY?!');
      yield g.say(null, 'Hazel dives into the bin and comes up holding an acorn that looks like every other acorn.');
      yield g.say(H, 'This is GARY. THE Gary. The first Gary. I lost him in 2019. I looked for him for an entire afternoon. Do you know how long an afternoon is for a squirrel?');
      yield g.say(K, 'About an afternoon.');
      yield g.say(H, 'It\'s FOREVER, Spike.');
      yield g.say(K, 'Hazel, you go quiet every time somebody says "Gary." I\'ve been counting. It\'s a lot of Garys.');
      yield g.say(H, 'Those were OTHER Garys! I\'ve been checking! Every Gary anybody mentioned, in every yard, on every street. None of them were him.');
      yield g.wait(0.8);
      yield g.say(null, 'Hazel holds Gary for a long moment. Nobody says anything. Even Pip.');
      yield g.say(H, '...I named Steven after the feeling of losing Gary. So I\'d hold on tighter.');
      yield g.wait(0.5);
      yield g.say(null, 'Hazel puts Gary back in the bin, gently, right on top, where he can see.');
      yield g.say(H, 'He\'s found who he is down here. He has friends. Nine thousand of them.');
      yield g.say(Q, '...You okay?');
      yield g.say(H, 'Yeah. I just needed to know where he went.');
    }
    P(m, ['bucket', 'crate'], 32, 9, { solid: false });
    m.check(32, 9, function* (g) {
      if (g.flag('lf.gary')) { yield g.say(null, 'The acorn bin. Gary is right on top, being a regular acorn, at peace.'); return; }
      yield* garyScene(g);
    });
    m.trigger(22, 13, 16, 3, function* (g) { yield* garyScene(g); }, { when: s => !s.flag('lf.gary') && !!s.flag('lf.metMitts') });

    // hub: phone + bench
    m.phone(50, 17);
    m.trigger(46, 14, 8, 7, function* (g) { yield* payRing(g, 'under.ring2'); }, { when: s => !s.flag('under.ring2') });
    rootBench(m, 13, 26);

    // heaps of lost stuff
    const heaps = [[12, 15], [14, 33], [20, 36], [40, 35], [47, 30], [48, 14], [44, 10], [11, 19], [26, 37], [37, 37]];
    const HEAPK = [['lostpile', { size: 0.9 }], ['crate', { stack: 2 }], ['umbrellatable', {}], ['barrel', {}], ['balloons', { colors: ['#e84a52', '#f2d24a', '#4a7ae8', '#ffffff'] }], ['lostpile', { size: 0.7 }], ['cart', {}], ['crate', {}], ['bicycle', { color: '#4a7ae8' }], ['lostpile', { size: 1 }]];
    heaps.forEach(([x, y], k) => { const [n, o] = HEAPK[k % HEAPK.length]; P(m, [n, 'lostpile'], x, y, { seed: k + 2, ...o }); });
    m.check(14, 33, function* (g) { yield g.say(null, 'A mountain of left mittens. Thousands of them. Every one is still warm, faintly, on the inside. Nobody can explain that.'); });
    m.check(40, 35, function* (g) { yield g.say(null, 'Frisbees, stacked like dinner plates. Every one was last seen "on the roof." This is the roof now.'); });
    m.check(48, 14, function* (g) { yield g.say(null, 'A pile of single sunglasses lenses, a heap of umbrellas, and one complete rowboat. Nobody knows how the rowboat got down here. The rowboat isn\'t talking.'); });
    m.check(20, 36, function* (g) { yield g.say(null, 'A shoebox labeled RETAINERS. Spike reaches for it and Shelly gently moves his paw away.'); });
    m.check(47, 30, function* (g) { yield g.say(null, 'Balloons. Hundreds of them, pressed against the ceiling, all slightly deflated, all very patient.'); });
    shroom(m, 10, 24, 0); shroom(m, 50, 27, 1); shroom(m, 20, 13, 2); shroom(m, 40, 13, 3); shroom(m, 30, 37, 0); shroom(m, 9, 5, 1); shroom(m, 54, 40, 2);
    crystal(m, 4, 4, 0); crystal(m, 56, 38, 1);
    m.light(30, 11, 70, '#ffe6b0'); m.light(30, 26, 90, '#ffd8a0');
    P(m, ['lamp'], 21, 16, { lit: true }); P(m, ['lamp'], 39, 16, { lit: true });
    m.present(5, 6, 'under_scarf', 'under.p_lf1');
    m.present(55, 40, 'momsoup', 'under.p_lf2');

    // ---- the clerk
    const mittsNpc = m.npc('mitts', 30, 11, {
      name: 'Mitts', ...art('mitten'), dir: 'down', face: true,
      talk: function* (g) {
        if (!g.flag('lf.metMitts')) {
          g.set('lf.metMitts');
          yield g.say('Mitts', [
            'Welcome to the Lost & Found. I\'m Mitts. Head Clerk. A left mitten. Obviously. Look around. It\'s ninety percent left mittens.',
            'Everything here fell out of somebody\'s life in Bellwether Park. Every kite, every frisbee, every glove from every ballgame since 1893.',
            'And everything here is waiting. For somebody to come back. It\'s the waiting that makes us... restless.',
          ]);
          yield g.say(Q, 'We need to get to the Heartroot. Is there a way across the pond?');
          yield g.say('Mitts', 'The kites could carry you. The kites can carry anything. But the kites won\'t do anything for anybody. They\'ve been let go of too many times.');
          yield g.say('Mitts', 'Tell you what. Help three of us get found — really found — and I\'ll bet the whole cave helps you get across.');
          yield g.say(H, 'Like a side quest! I love a side quest. Steven loves a side quest.');
          yield* checkClaims(g);
          return;
        }
        const n = CLAIMS(g.state);
        const opts = ['Shop', 'Claims', 'Bye'];
        const i = yield g.ask(n >= 3 ? 'Mitts: "Best week this office has ever had."' : 'Mitts: "Reclaiming something? Claiming something? Feeling something?"', opts);
        if (i === 0) yield g.shop('under_lostfound');
        else if (i === 1) {
          const lines = [];
          lines.push(g.flag('lf.mittens') ? 'Lefty and Righty: REUNITED. (I cried. Mittens can cry. It\'s just wool getting heavier.)' : 'Lefty, by the scarf rug, is missing a Righty. I hear one is hiding in the root tunnels, somewhere south.');
          lines.push(g.flag('lf.kite') ? 'Skye the kite: RE-STRUNG. Ready to fly.' : 'Skye, the kite by the east wall, lost her string. It\'ll be tangled in the roots somewhere. Kites always end up in trees, even underground.');
          lines.push(g.flag('lf.buttons') ? 'Mr. Buttons: CHECKED OUT, in your care, pending delivery to owner. Don\'t lose him. He\'d just end up back here, and the paperwork is a nightmare.' : 'Mr. Buttons, the bear by the sandbox, wants to go home. Ask him nicely. He\'s from the seventies, he likes "nicely."');
          yield g.say('Mitts', lines);
          yield* checkClaims(g);
        } else yield g.say('Mitts', 'If you lose anything down here, you know where it\'ll end up.');
      },
    });

    // talk to Mitts across the counter
    m.check(28, 13, function* (g) { yield* mittsNpc.talk(g); }, { w: 5 });

    // ---- claim 1: Lefty + Righty
    m.npc('lefty', 17, 29, {
      name: 'Lefty', ...art('mitten'), dir: 'right',
      talk: function* (g) {
        if (g.flag('lf.mittens')) {
          if (!g.flag('lf.mittenGot')) { yield g.say('Lefty', 'You still need your mitten! Off the warm pile. Here.'); if (yield g.give('under_mitten')) g.set('lf.mittenGot'); return; }
          yield g.say('Lefty', 'We\'re going to the parade. Together. On the same float. On the same HAND, if anybody will have us.');
          yield g.say('Righty', '...hi. I\'m out of hiding. It\'s loud out here. I love it.');
          return;
        }
        g.set('lf.metLefty');
        if (g.has('under_righty')) {
          yield g.say(null, 'Righty peeks out of Shelly\'s bag.');
          yield g.say('Righty', '...Lefty?');
          yield g.say('Lefty', '...RIGHTY?');
          yield g.wait(0.4);
          yield g.say(null, 'Two mittens, apart since a sledding accident in 1987, hold each other like the hands they were knitted for.');
          yield g.say(K, 'I am not crying. I\'m a hedgehog. We leak sometimes. It\'s a spine thing.');
          g.take('under_righty');
          g.set('lf.mittens');
          g.npc('righty_lf').show();
          yield g.say('Lefty', 'Thank you. I\'d give you a hand, but we only just got ours back. Take this instead — it\'s off the warm pile.');
          if (yield g.give('under_mitten')) g.set('lf.mittenGot');
          yield* checkClaims(g);
          return;
        }
        yield g.say('Lefty', 'I\'m Lefty. A left mitten. I know, I know, that narrows it down to "everybody."');
        yield g.say('Lefty', 'But I\'m not EVERY left mitten. I had a Righty. Red, like me. Little snowflake on the cuff. Shy. Hid from everything. Hid from ME once, for a week, in a coat sleeve.');
        yield g.say('Lefty', 'If you see him... tell him it\'s safe to come out.');
        yield* checkClaims(g);
      },
    });
    m.npc('righty_lf', 18, 29, {
      name: 'Righty', ...art('mitten'), dir: 'left', when: s => !!s.flag('lf.mittens'),
      talk: function* (g) { yield g.say('Righty', 'I\'m not hiding anymore. Well. I\'m hiding a little behind Lefty. That\'s different. That\'s cuddling.'); },
    });

    // ---- claim 2: Skye the kite
    m.npc('skye', 46, 19, {
      name: 'Skye', ...art('kite'), dir: 'left',
      talk: function* (g) {
        if (g.flag('lf.kite')) {
          if (g.flag('under.kites')) yield g.say('Skye', 'The kites are at the pond dock! West shore! We are SO ready! We have never been more ready! Kites are mostly readiness!');
          else yield g.say('Skye', 'I can feel wind again. There\'s no wind down here. I can feel it anyway. That\'s what a string does.');
          return;
        }
        g.set('lf.metSkye');
        if (g.has('under_string')) {
          yield g.say('Skye', 'Is that... is that MY string? Four hundred feet, slight fray at the two-hundred mark, smells like 1983?');
          yield g.say(I, 'It smells like 1983 and also now a little like me.');
          yield g.say(null, 'Pip ties the string on. Skye lifts — just an inch off the cave floor — and trembles all over with joy.');
          g.take('under_string');
          g.set('lf.kite');
          yield g.say('Skye', 'A kite without a string isn\'t free. It\'s just lost. Thank you. Thank you. I\'ll talk to the others.');
          yield* checkClaims(g);
          return;
        }
        yield g.say('Skye', 'I\'m Skye. Kite. Diamond model, 1983. I was the highest kite at the Bellwether Day picnic. Then my string snapped and I flew for nine glorious minutes.');
        yield g.say('Skye', 'Then I landed in the Old Oak. Then a drain. Then here. A kite without a string is just a sail with dreams.');
        yield g.say('Skye', 'It\'s tangled in the roots somewhere. I\'d look myself, but I can\'t go anywhere without a string. That\'s the whole problem.');
        yield* checkClaims(g);
      },
    });
    for (const [x, y] of [[49, 21], [44, 22], [50, 26]]) P(m, ['balloons'], x, y, { solid: false, colors: ['#e84a52', '#c8a0ff', '#f2d24a'] });

    // ---- claim 3: Mr. Buttons (to be returned to Professor Plumb at the parade)
    m.npc('buttons', 31, 32, {
      name: 'Mr. Buttons', ...art('teddy', 'mitten'), dir: 'down', when: s => !s.flag('lf.buttons'),
      talk: function* (g) {
        yield g.say('Mr. Buttons', [
          'Well, hello there, little travelers. I\'m Mr. Buttons. Bear. Est. 1979. Corduroy, mostly.',
          'I belonged to a little girl named Penelope. Glasses, pigtails, and a pocket full of breadcrumbs. She fed the ducks every single morning.',
          'One day she set me down by the pond to point at a duck, and then it rained, and then I was down a storm drain, and then it was forty-some years.',
        ]);
        yield g.say(Q, 'Breadcrumbs... every morning... by the pond...');
        yield g.say(Q, '...Penelope. The Duck Lady. Professor Plumb. She fed me every morning. Nine years.');
        yield g.say('Mr. Buttons', 'She became a professor? Oh, I always knew. She used to try to teach me fractions.');
        const i = yield g.ask('Take Mr. Buttons home to Professor Plumb?', ['We\'ll take you home', 'Not yet']);
        if (i === 0) {
          yield g.say('Mr. Buttons', 'Oh, that would be just super. I\'ll ride in the bag. I\'m used to tight spaces. I was in a drain.');
          if (!(yield g.give('under_buttons'))) { yield g.say('Mr. Buttons', 'Oh, your bag\'s full. That\'s all right. I\'ll be right here. I\'m very patient. I\'m stuffed with it.'); return; }
          g.set('lf.buttons');
          g.npc('buttons').hide();
          yield* checkClaims(g);
        } else yield g.say('Mr. Buttons', 'That\'s all right. I\'ve waited this long. I\'m very patient. I\'m stuffed with it.');
      },
    });

    // ---- other lost things (flavor)
    m.npc('disco', 24, 31, {
      name: 'Disco', ...art('frisbee', 'capsule', 'mitten'), dir: 'right', wander: 2,
      talk: function* (g) {
        yield g.say('Disco', 'Frisbee. Name\'s Disco. I always come back. That\'s my whole thing. That\'s the promise of the frisbee.');
        yield g.say('Disco', 'I came back four hundred times. And then one time, nobody threw me again. One time. That\'s all it takes.');
        const i = yield g.ask('Disco looks at you hopefully.', ['Throw Disco', 'Not now']);
        if (i === 0) {
          yield g.say(null, 'Spike throws Disco across the cavern. Disco sails, curves, glows a little, and comes right back to Spike\'s paws.');
          yield g.say('Disco', 'STILL GOT IT. Thank you. I needed that more than you\'ll ever know. Go on, take a spare. We\'re stacked.');
          if (!g.flag('lf.discoGift') && (yield g.give('under_frisbee'))) g.set('lf.discoGift');
        }
      },
    });
    m.npc('keys', 14, 23, {
      name: 'Car Keys', ...art('keys', 'capsule', 'mitten'), dir: 'right',
      talk: function* (g) {
        yield g.say('Car Keys', 'Everybody\'s always looking for me. I can feel it. Right now, somewhere, a man is patting all his pockets.');
        yield g.say('Car Keys', 'It\'s a lot of pressure. Being looked for. Honestly, I needed the break.');
      },
    });
    m.npc('shades', 36, 31, {
      name: 'Shades', ...art('sunglasses', 'capsule', 'mitten'), dir: 'left',
      talk: function* (g) {
        yield g.say('Shades', 'Sunglasses. The tragic thing is, I was on her head. The whole time. She looked for an hour. I was ON HER HEAD.');
        yield g.say('Shades', 'Then she bought new ones and set me on a bench and walked off. That\'s the part I don\'t talk about.');
      },
    });
    m.npc('homework', 44, 28, {
      name: 'Homework', ...art('homework', 'capsule', 'mitten'), dir: 'left',
      talk: function* (g) {
        yield g.say('Homework', 'Algebra II, Chapter 4, problems 1 through 30, odd. Due 1994.');
        yield g.say('Homework', 'The dog did not eat me. I want that on the record. I blew away. Nobody believed him. Nobody ever believes the kid.');
        yield g.say(I, 'A dog tried to eat ME once. Room 4B, show-and-tell. Ended fine. We don\'t talk.');
      },
    });
    m.npc('gloria', 21, 18, {
      name: 'Gloria', ...art('balloon', 'kite'), dir: 'right',
      talk: function* (g) {
        yield g.say('Gloria', 'Balloon. Red. Birthday party, 2002. Everybody else\'s balloon went UP. Somehow I went DOWN.');
        yield g.say('Gloria', 'I\'m not upset. I\'m just a contrarian. You can be a contrarian balloon. It\'s allowed.');
      },
    });
    m.npc('hat', 40, 25, {
      name: 'Bucket Hat', ...art('bucket_hat', 'hat', 'mitten'), dir: 'left',
      talk: function* (g) {
        if (!g.flag('ch8.excavator')) {
          yield g.say('Bucket Hat', 'We all heard the drill. Everyone down here did. It shook the Lost & Found so hard we got a little more lost.');
          yield g.say('Bucket Hat', 'The Heartroot\'s past the pond. Past the old fountain. You\'ll know it. It\'s the part of the dark that\'s breathing.');
        } else yield g.say('Bucket Hat', 'Everything\'s settled down. Funny. Nobody came back for any of us, but we feel more found anyway.');
      },
    });

    // wild ones outside the hall (lost things that got tired of waiting)
    m.spawns([{ x: 3, y: 3, w: 8, h: 4 }, { x: 46, y: 37, w: 9, h: 4 }], [['mitten', 3], ['kite', 2], ['capsule', 1]], 4);

    // more heaps, everywhere, of everything
    const MORE = [['umbrellatable', {}], ['crate', { stack: 2 }], ['lostpile', { size: 0.8 }], ['bucket', {}], ['barrel', {}], ['papers', {}], ['lostpile', { size: 0.6 }], ['conestack', {}]];
    for (const [x, y, k] of [[16, 10, 1], [42, 9, 2], [13, 29, 3], [26, 34, 4], [49, 32, 5], [49, 17, 6], [34, 35, 7], [11, 16, 8]]) { const [n, o] = MORE[k - 1]; P(m, [n, 'lostpile'], x, y, { seed: k + 10, ...o }); }
    m.check(16, 10, function* (g) { yield g.say(null, 'Umbrellas. Thousands. Every one of them was left on a bench the one day it didn\'t rain.'); });
    m.check(42, 9, function* (g) { yield g.say(null, 'Baseball gloves, all the way back to 1904. One still has the ball in it. Somebody caught it. Then forgot they caught it.'); });
    m.check(13, 29, function* (g) { yield g.say(null, 'Retainers? No, those are in the shoebox. This is a pile of single earrings. They are all hoping. That\'s what earrings do.'); });
    m.check(26, 34, function* (g) { yield g.say(null, 'Sand buckets and shovels, a whole beach\'s worth. The sand under them was lost too, apparently, by the bucket.'); });
    m.check(49, 17, function* (g) { yield g.say(null, 'Library books, overdue since the 1950s. The fines would be... Pip starts counting and has to sit down.'); });
    m.check(34, 35, function* (g) { yield g.say(null, 'Love letters that blew out of pockets. You don\'t read them. Shelly is firm about that. You can tell some of them worked out, though. They\'re folded very carefully.'); });
    m.npc('yoyo', 40, 31, {
      name: 'Yo-Yo', ...art('yoyo', 'capsule', 'mitten'), dir: 'left', wander: 1,
      talk: function* (g) {
        yield g.say('Yo-Yo', 'Yo-yo. Lost 1991. I went down and didn\'t come back up. Happens to the best of us.');
        yield g.say(I, '...I had a yo-yo. In Room 4B. I lost it. Were you... red? With a smiley face?');
        yield g.say('Yo-Yo', 'Blue. With a frowny face. That\'s the other guy. Nice try, kid.');
      },
    });
    m.npc('glove', 18, 20, {
      name: 'Old Glove', ...art('glove', 'mitten'), dir: 'right',
      talk: function* (g) {
        yield g.say('Old Glove', 'Baseball glove. Bellwether Bluebirds, 1958 season. We lost the championship, and then my kid lost me. Same afternoon. Bad day.');
        yield g.say('Old Glove', 'He\'d be an old man now. I hope he got a new glove. I hope he caught something good with it.');
      },
    });
    m.npc('worm_lf', 19, 22, {
      name: 'Earl', ...art('earthworm', 'worm'), dir: 'right', wander: 2,
      talk: function* (g) {
        yield g.say('Earl', 'Earl. Worm. I\'m not lost. I just work here. Night janitor. I eat the dirt that gets on everything. It\'s a whole system.');
      },
    });
    m.npc('glowworm_lf', 38, 20, {
      name: 'Lamp', ...art('glowworm'), dir: 'left', wander: 1,
      talk: function* (g) {
        yield g.say('Lamp', 'I\'m the reading light. Mitts reads the claim forms by me. Sixty years of claim forms. I\'ve read them all over his shoulder.');
        yield g.say('Lamp', 'My favorite is "one (1) left shoe, sparkly, lost at prom, 1977." Nobody ever came for it. I think about her a lot.');
      },
    });
    // the hoard in the middle of the cavern
    P(m, ['rowboat', 'dock', 'log'], 30, 24, { color: '#c8503a' }); P(m, ['lamp'], 29, 19, { lit: true }); P(m, ['lamp'], 33, 19, { lit: true });
    m.check(30, 24, function* (g) {
      yield g.say(null, 'The rowboat. RENT ME — 25¢ AN HOUR, BELLWETHER BOATHOUSE, 1952. Somebody rented it in 1952 and has, technically, still got it.');
      yield g.say(I, 'That\'s like seven hundred thousand quarters. Somebody owes the boathouse SO much money.');
    }, { w: 2 });
    P(m, ['lostpile', 'umbrellatable'], 25, 21, { variant: 1, seed: 3 });
    m.check(25, 21, function* (g) { yield g.say(null, 'An umbrella heap. Every umbrella that was left on a bench on the one day it didn\'t rain. All of them are open, just in case.'); });
    P(m, ['lostpile'], 35, 28, { variant: 2, seed: 8 }); for (const [x, y, c] of [[33, 27, '#e84a52'], [37, 28, '#4a7ae8'], [36, 29, '#a868d8']]) P(m, ['mitten'], x, y, { color: c, flip: x % 2 === 0, solid: false });
    m.check(35, 28, function* (g) { yield g.say(null, 'The mitten mound. Every one is a left mitten. There is one right mitten in the entire cave, and he was hiding.'); });
    P(m, ['lostpile'], 27, 29, { variant: 3, seed: 41 }); P(m, ['lostpile'], 32, 31, { variant: 4, seed: 5 }); P(m, ['lostpile'], 39, 22, { variant: 0, seed: 6 });
    m.check(27, 29, function* (g) { yield g.say(null, 'Frisbees, stacked like plates for a party of giants. A few of them wobble when you walk past, hoping.'); });
    P(m, ['bicycle'], 36, 21, { color: '#e84a8a' });
    m.check(36, 21, function* (g) { yield g.say(null, 'A pink bicycle with streamers and a bell. A tag: "LOCKED TO A TREE, 1988. TREE GREW AROUND LOCK. TREE SAYS SORRY."'); });
    P(m, ['cart'], 24, 30);
    m.check(24, 30, function* (g) { yield g.say(null, 'A shopping cart. Nobody lost it. It just wandered off. Shopping carts do that. It\'s a whole thing with them.'); });
    P(m, ['crate'], 21, 25, { stack: 2 }); P(m, ['barrel'], 38, 25); P(m, ['cone'], 39, 26);
    // the regulars gather in little crowds
    critter(m, 'mouse_lf', 33, 22, 'mouse', 'Archivist Mouse', ['Every lost thing gets a card. Every card gets a drawer. Every drawer gets a mouse. I\'m the drawer mouse.']);
    critter(m, 'bat_lf', 26, 25, 'bat', 'Bat', ['Squeak. (I sleep in the umbrella heap. Upside down, in an open umbrella. It\'s the most natural thing in the world.)'], { wander: 0 });
    wallDecor(m, 22, 0.22, ['shroom', 'lost', 'crystal', 'item', 'root', 'item', 'pebble', 'puddle']);

    m.onEnter(function* (g) {
      if (!g.flag('lf.intro')) {
        g.set('lf.intro');
        yield g.say(null, 'The tunnel opens into a cavern stacked to the ceiling with... stuff. Mittens. Frisbees. Kites. Umbrellas. A rowboat.');
        yield g.say(null, 'Every lost thing from every afternoon in Bellwether Park, all of it waiting in the warm dark.');
        yield g.say(K, 'So this is where it all goes.');
        yield g.say(S, 'My first sunhat is down here somewhere. 1971. ...I\'m not going to look. I\'m happy for it.');
        yield g.objective('Talk to the clerk at the Lost & Found counter.');
      }
    });
  },
});

// ============================================================================
// under_pond — the Underground Pond + the buried 1893 fountain
// ============================================================================
function* kiteCross(g, east) {
  if (!g.flag('under.kites')) {
    yield g.say(null, east ? 'The far shore is a long way off.' : 'The Underground Pond stretches off into the dark. It is perfectly still and perfectly black and nobody wants to swim in it.');
    if (!east) {
      yield g.say(Q, 'I could fly. ...Just me, though.');
      yield g.say(K, 'I\'m not swimming. Hedgehogs can swim. I just won\'t. On principle.');
      if (!g.flag('lf.metMitts')) yield g.objective('Find a way across the Underground Pond. (Maybe the Lost & Found can help.)');
    }
    return;
  }
  if (!g.flag('under.crossed')) {
    g.set('under.crossed');
    yield g.say(null, 'A great rustle comes out of the dark — and then kites. Dozens of them. Hundreds. Diamonds, deltas, box kites, a dragon kite with a 1980s mustache.');
    yield g.say('Skye', 'ALL ABOARD! Hold onto a string! Any string! Don\'t hold onto the dragon\'s mustache, he\'s sensitive!');
    yield g.say(I, 'This is the greatest moment of my life. I am going to remember this for EVER. I\'m a hamster, so that\'s about two years. But still.');
  } else yield g.say('Skye', 'Back across? Grab a string!');
  g.sfx && g.sfx('whoosh');
  if (east) yield g.warp('under_pond', 17, 22, 'left');
  else yield g.warp('under_pond', 55, 22, 'right');
  if (!east && !g.flag('under.landed')) {
    g.set('under.landed');
    yield g.say(null, 'The kites set the party down on the far shore, light as a held breath, and drift back into the dark.');
    yield g.say(H, 'Something\'s down here. Something big and made of stone. Look!');
    yield g.objective('Explore the far shore. Find the way to the Heartroot.');
  }
}

defineMap('under_pond', {
  name: 'The Underground Pond', w: 72, h: 44, music: 'underground', bg: 'underground', dark: 0.5, ground: T.VOID,
  build(m) {
    m.ellipse(T.CAVE, 11, 22, 11, 16);
    m.path(T.CAVE, [[0, 22], [4, 22]], 3);
    m.ellipse(T.CAVE, 61, 22, 11, 17);
    m.path(T.CAVE, [[64, 30], [71, 30]], 3);
    m.ellipse(T.WATER, 36, 22, 17, 19);
    m.ellipse(T.DEEP, 36, 22, 14, 16);
    m.ellipse(T.SAND, 38, 21, 2.2, 1.6); m.set(T.DEEP, 36, 20); m.set(T.DEEP, 40, 20); m.set(T.DEEP, 36, 22); m.set(T.DEEP, 40, 22);   // a tiny round island
    // west & east shores keep a little sand
    m.ellipse(T.SAND, 17, 22, 2, 3); m.ellipse(T.SAND, 54, 22, 2, 3);
    // buried 1893 fountain plaza (east)
    m.ellipse(T.BRICK, 61, 13, 8, 5);
    m.ellipse(T.PLAZA, 61, 13, 6, 4);
    m.path(T.BRICK, [[56, 22], [61, 17]], 2);
    m.path(T.BRICK, [[61, 17], [63, 29]], 2);
    m.ellipse(T.GLOW, 61, 33, 3, 1.5);
    rim(m, 31);

    m.spawn('fromLostFound', 2, 22, 'right');
    m.spawn('fromCut', 68, 30, 'left');
    m.start(2, 22, 'right');
    m.warp(0, 20, 1, 5, 'under_lostfound', 'fromPond');
    m.warp(71, 28, 1, 5, 'under_cut', 'fromPond');

    // docks + crossing
    P(m, ['dock'], 19, 23);
    P(m, ['dock'], 52, 23);
    m.check(19, 21, function* (g) { yield* kiteCross(g, false); }, { w: 2, h: 3 });
    m.check(52, 21, function* (g) { yield* kiteCross(g, true); }, { w: 2, h: 3 });
    m.trigger(17, 20, 1, 5, function* (g) {
      if (g.flag('under.kites')) {
        yield g.say(null, 'The kites are hovering over the dock, strings dangling, waiting for you to grab on.');
        yield g.objective('Grab a kite string at the dock to cross the pond.');
      }
    }, { once: 'under.kiteHint', when: s => !!s.flag('under.kites') });

    // the buried 1893 fountain
    P(m, ['oldfountain', 'fountain'], 61, 13, { old: true });
    m.light(61, 12, 80, '#9ae0ff');
    m.check(58, 15, function* (g) {
      yield g.say(null, 'A bronze plaque, green with age: "BELLWETHER PUBLIC FOUNTAIN, 1893. For the Refreshment of All Persons, Horses, and Well-Behaved Dogs."');
      yield g.say(null, 'Underneath, smaller: "Relocated 1931 (Underground) To Make Way For A Better Fountain."');
      yield g.say(S, 'Fountain number one. Mom told me about it. She had her first date in it. 1901.');
      yield g.say(S, 'She does not... discuss it further.');
    });
    m.check(64, 15, function* (g) {
      if (g.flag('under.oldCoins')) { yield g.say(null, 'The fountain basin. Still full, somehow, of clear water that tastes faintly of tree.'); return; }
      g.set('under.oldCoins');
      yield g.say(null, 'The old basin is still full of water — and still full of wishes. Coins from 1893, 1904, 1919...');
      yield g.say(I, 'Are these still money? Are these MORE money? Is old money more money? Somebody tell me how money works.');
      yield g.say(null, 'Shelly fishes out a pawful. The wishes have all been granted or forgotten. Either way, they\'re done with the coins.');
      g.coins(300);
      yield g.say(null, 'Got 300 coins\' worth of very old wishes.');
    });
    m.check(57, 11, function* (g) {
      if (!g.flag('under.blueprint')) g.set('under.blueprint');
      yield g.say(null, 'A rolled-up blueprint, wedged under the fountain\'s rim, swollen with damp. "BELLWETHER PARK — MASTER PLAN, rev. 1. V. LUMEN, Landscape Architect. 1994."');
      yield g.say(null, 'Scribbled in the margin in a young man\'s handwriting: "Find out where the old fountain went. Someone should know. Someone should remember."');
      yield g.say(Q, 'He lost it. Thirty years ago. It ended up down here, like everything else.');
      yield g.say(K, 'And he still wants to pave over it. People are complicated. Hedgehogs too. Mostly people.');
    });
    for (const [x, y] of [[55, 10], [67, 10], [55, 16], [67, 16]]) P(m, ['streetlamp_iron', 'lamp'], x, y, { lit: true, old: true });
    P(m, ['statue'], 69, 13);
    m.check(69, 13, function* (g) {
      yield g.say(null, 'A statue of a man in a very tall hat feeding a pigeon. The plaque says FOUNDER. The pigeon\'s plaque says ALSO FOUNDER.');
      yield g.say(H, 'That\'s Mr. Pell! That\'s— no. That\'s an OLD Mr. Pell. Is there always a Mr. Pell?');
      yield g.say(S, '...There\'s always a Mr. Pell.');
    });
    thing(m, ['sign'], 59, 19, function* (g) {
      yield g.say(null, 'An 1890s park sign: "NO SWIMMING. NO SPITTING. NO VELOCIPEDES. NO SPOONING AFTER DUSK."');
      yield g.say(I, 'What\'s spooning?');
      yield g.say(K, 'Old-timey hand-holding. Very scandalous in 1893.');
    });

    // east hub: phone + bench
    m.phone(66, 24);
    m.trigger(62, 21, 8, 7, function* (g) { yield* payRing(g, 'under.ring3'); }, { when: s => !s.flag('under.ring3') });
    rootBench(m, 57, 26);

    // west shore NPCs
    m.npc('clarence', 18, 27, {
      name: 'Clarence', ...art('cavefish', 'glowworm'), dir: 'up',
      talk: function* (g) {
        yield g.say('Clarence', 'Clarence. Blind cave fish. I\'ve never seen anything. Not one thing. My whole life.');
        yield g.say('Clarence', 'People think that\'s sad. But I\'ve never seen a parking garage, either. I\'ve never seen a man in wingtips. I think I\'m doing great.');
        if (g.flag('ch8.excavator')) yield g.say('Clarence', 'The water stopped shaking. I can\'t see it, but I can feel it being still. It\'s nice. It\'s like being hugged by a bathtub.');
      },
    });
    m.npc('rubberduck', 16, 15, {
      name: 'Rubber Duck', ...art('rubberduck', 'mitten'), dir: 'down',
      talk: function* (g) {
        if (!g.flag('under.rubberduck')) {
          g.set('under.rubberduck');
          yield g.say(null, 'A rubber duck, faded almost white, sits on the shore facing the water.');
          yield g.say(Q, '...');
          yield g.say(Q, 'It\'s not a duck. It\'s a feeling of a duck.');
          yield g.say(null, 'Quack sits down next to it for a moment. Neither of them says anything. Then the rubber duck squeaks, once, very softly.');
          yield g.say(Q, 'Okay. Okay. I will.');
          yield g.say(H, 'What did it say?');
          yield g.say(Q, 'It said "go get \'em." Probably. Rubber is a hard language.');
          return;
        }
        yield g.say(null, 'The rubber duck faces the water, keeping watch. Somebody has to.');
      },
    });
    shroom(m, 6, 12, 0); shroom(m, 4, 28, 1); shroom(m, 14, 33, 2); shroom(m, 9, 8, 3);
    shroom(m, 58, 31, 0); shroom(m, 66, 33, 1); shroom(m, 69, 20, 2); shroom(m, 52, 30, 3);
    crystal(m, 3, 18, 0); crystal(m, 12, 36, 1); crystal(m, 65, 5, 2); crystal(m, 54, 34, 0);
    stalag(m, 7, 17); stalag(m, 13, 9); stalag(m, 8, 30); stalag(m, 3, 25); stalag(m, 63, 37); stalag(m, 69, 35); stalag(m, 55, 6);
    P(m, ['lilypad'], 26, 14, { solid: false }); P(m, ['lilypad'], 44, 30, { solid: false }); P(m, ['lilypad'], 23, 28, { solid: false });
    m.light(36, 22, 120, '#3a6ab0');
    m.present(4, 33, 'pep', 'under.p_pond1');
    m.present(67, 35, 'feast', 'under.p_pond2');
    m.present(56, 7, 'golden_slingshot', 'under.p_pond3');

    // enemies (Lv 27-28)
    m.spawns([{ x: 3, y: 8, w: 8, h: 6 }, { x: 3, y: 28, w: 10, h: 6 }], [['glowworm', 3], ['worm', 2], ['mitten', 1]], 3);
    m.spawns([{ x: 56, y: 30, w: 10, h: 6 }, { x: 64, y: 18, w: 5, h: 8 }], [['capsule', 3], ['worm', 2], ['tendril', 2], ['kite', 1]], 4);

    m.npc('frog_pond', 14, 12, {
      name: 'Ribbert', ...art('frog', 'glowworm'), dir: 'right', wander: 1,
      talk: function* (g) {
        yield g.say('Ribbert', 'Frog. Cave frog. I came down here for the acoustics. Listen. RIBBIT. ...hear that? The echo goes on for nine seconds.');
        yield g.say('Ribbert', 'Lately the echo comes back sounding like "ow." That\'s not my echo. Somebody\'s using my echo.');
      },
    });
    m.npc('glowworm_pond', 6, 30, {
      name: 'Dot', ...art('glowworm'), dir: 'right', wander: 2,
      talk: function* (g) { yield g.say('Dot', 'Everybody down here glows a little. You get used to it. You start glowing a little too, if you stay long enough. Look at your duck.'); yield g.say(Q, '...I\'m not glowing.'); yield g.say(null, '(She is glowing.)'); },
    });
    m.npc('mole_pond', 62, 28, {
      name: 'Prudence', ...art('mole', 'worm'), dir: 'left',
      talk: function* (g) {
        yield g.say('Prudence', 'Prudence Molesworth. Historical Society. Dirk\'s sister. I don\'t do real estate, I do PRESERVATION.');
        yield g.say('Prudence', 'This fountain was moved underground in 1931 because the city wanted a "better" one. The better one cracked in 1958. They always crack. The roots keep moving. I\'ve written the city eleven letters about it. They wrote back once. It was a coupon.');
      },
    });
    // the pond: glowing lilies, stepping stones, an island with a pale glint
    for (const [x, y] of [[25, 12], [30, 31], [43, 13], [47, 27], [33, 8], [27, 35], [45, 35], [40, 29]]) { P(m, ['lilypad'], x, y, { solid: false }); m.light(x, y, 18, '#8af0c8'); }
    for (const [x, y] of [[22, 24], [24, 25], [27, 24], [30, 23], [33, 23]]) P(m, ['pebbles', 'rock'], x, y, { seed: x, size: 0.6, solid: false });
    crystal(m, 38, 21, 0); m.light(38, 20, 40, '#ffffff');
    // out on the open water: rocks, drifting lost things, glowing fish
    for (const [x, y, z] of [[28, 9, 0.9], [44, 8, 0.7], [24, 30, 1], [46, 32, 0.8], [33, 36, 0.6], [41, 17, 0.6], [29, 18, 0.7]]) P(m, ['rock'], x, y, { dark: true, size: z, solid: false });
    for (const [x, y, n, o] of [[35, 12, 'mitten', { color: '#e84a52' }], [43, 25, 'papers', { seed: 3 }], [31, 28, 'mitten', { color: '#4a7ae8', flip: true }], [26, 21, 'skateboard', {}], [47, 19, 'mitten', { color: '#f2d24a' }]]) P(m, [n], x, y, { ...o, solid: false });
    for (const [x, y] of [[37, 15], [32, 26], [43, 29], [27, 13], [40, 35]]) { m.light(x, y, 22, '#ffb070'); }
    for (const [x, y, k] of [[37, 15, 'koi'], [32, 26, 'goldfish'], [43, 29, 'koi'], [27, 13, 'goldfish'], [40, 35, 'koi']]) m.npc(`pondfish_${x}_${y}`, x, y, { name: 'Glowfish', critter: k, enemyArt: 'glowworm', dir: x % 2 ? 'left' : 'right' });
    P(m, ['reeds', 'cattails'], 20, 18); P(m, ['cattails', 'reeds'], 21, 27); P(m, ['reeds'], 51, 18); P(m, ['cattails', 'reeds'], 50, 27);
    P(m, ['rowboat'], 51, 23, { color: '#3a7ac8', flip: true });
    m.check(51, 23, function* (g) { yield g.say(null, 'A little blue rowboat, tied to nothing, going nowhere, perfectly happy. The oars are inside. They are also lost and found property.'); });
    // anglers on each shore
    critter(m, 'beaver_pond', 17, 25, 'beaver', 'Bob', ['Bob. Beaver. Been fishing this pond eleven years. Never caught a thing. Don\'t want to. What would I do with it?', 'The water\'s so dark you can\'t see your own reflection. Very restful. I was getting tired of my face.'], { wander: 0, dir: 'right' });
    critter(m, 'possum_pond', 54, 25, 'possum', 'Marjorie', (g) => g.flag('ch8.excavator') ? 'Fish are biting again. Well. Nibbling. Underground fish have very gentle mouths.' : 'Shh. I\'m fishing. Also I\'m playing dead. I can do both. It\'s called multitasking, dear.', { wander: 0, dir: 'left' });
    // west shore camp
    rootBench(m, 8, 22); P(m, ['lamp'], 10, 21, { lit: true }); P(m, ['crate'], 6, 21); P(m, ['cooler', 'crate'], 7, 24);
    m.check(6, 21, function* (g) { yield g.say(null, 'A crate of camping supplies stenciled LUMEN SURVEY TEAM 2. Inside: marshmallows, a harmonica, and a survey report that just says "it\'s so pretty down here."'); });
    critter(m, 'bat_pond', 4, 20, 'bat', 'Bat', ['Squeak. (Team 2 left their marshmallows. We\'re not going to eat them. We\'re fruit bats. We\'re going to look at them.)']);
    critter(m, 'frog_pond2', 11, 25, 'frog', 'Tadpole Gang', ['Ribbit. We\'re the Tadpole Gang. We were tadpoles last month. We still have the jackets.'], { wander: 2 });
    // satellite Lost & Found desk near the glow puddle (last shop before the Cut)
    m.npc('lf_satellite', 59, 33, {
      name: 'Mittens (Satellite Office)', ...art('mitten'), dir: 'up',
      talk: function* (g) {
        yield g.say('Mittens (Satellite Office)', 'Lost & Found, Satellite Office. Mitts sent me. He says you\'re going somewhere loud and you should bring snacks.');
        const i = yield g.ask('Browse the satellite office?', ['Shop', 'No thanks']);
        if (i === 0) yield g.shop('under_lostfound');
      },
    });
    P(m, ['counter'], 60, 33, { w: 3, color: '#8a5a3a' });
    wallDecor(m, 32, 0.18);

    m.onEnter(function* (g) {
      if (!g.flag('under.pondIntro')) {
        g.set('under.pondIntro');
        yield g.say(null, 'An underground pond, wide and black and absolutely still. Far across it, something pale glints in the dark.');
        yield g.say(Q, 'It\'s like my pond. If my pond had never seen the sky.');
        if (!g.flag('under.kites')) yield g.objective('Find a way across the Underground Pond. (The Lost & Found\'s kites might help.)');
        else yield g.objective('Grab a kite string at the dock to cross the pond.');
      }
    });
  },
});

// ============================================================================
// under_cut — Lumen's machine-cut tunnel; boss THE EXCAVATOR
// ============================================================================

defineMap('under_cut', {
  name: 'The Cut', w: 64, h: 26, music: 'underground', ambient: 'underground', bg: 'underground', dark: 0.4, ground: T.VOID,
  build(m) {
    m.rect(T.SOIL, 0, 9, 64, 8);
    m.rect(T.CONCRETE, 0, 11, 64, 4);
    m.rect(T.CONCRETE, 12, 3, 10, 6);          // equipment bay
    m.rect(T.SOIL, 34, 17, 9, 5);              // supply cache
    m.ellipse(T.CAVE, 6, 20, 5, 3);            // a natural pocket the bore cut through
    m.path(T.CAVE, [[6, 17], [6, 16]], 3);
    m.ellipse(T.ROOTS, 63, 6, 3, 4);           // roots bulging through the end wall
    m.ellipse(T.ROOTS, 63, 20, 3, 4);
    m.rect(T.GLOW, 58, 11, 6, 4);
    m.ellipse(T.WATER, 39, 21, 1.4, 1);
    rim(m, 41);

    m.spawn('fromPond', 2, 13, 'right');
    m.spawn('fromHeart', 60, 13, 'left');
    m.start(2, 13, 'right');
    m.warp(0, 10, 1, 6, 'under_pond', 'fromCut');
    const toHeart = m.warp(63, 11, 1, 4, 'under_heart', 'fromCut');
    toHeart.when = s => !!s.flag('ch8.excavator');
    toHeart.blocked = function* (g) { yield g.say(null, 'THE EXCAVATOR is in the way. Its bucket is the size of a garden shed.'); };

    // lighting + Lumen dressing
    for (let x = 4; x < 60; x += 8) { worklight(m, x, 9); }
    for (let x = 8; x < 58; x += 12) cone(m, x, 16);
    P(m, ['barrier', 'chainfence', 'fence'], 26, 16);
    P(m, ['pipes', 'dirtpile', 'trashcan'], 36, 18); P(m, ['pipes', 'dirtpile', 'trashcan'], 38, 18); P(m, ['pipes', 'dirtpile', 'trashcan'], 40, 20);
    P(m, ['trailer', 'pipes', 'trashcan'], 17, 4);
    thing(m, ['sign'], 10, 10, function* (g) {
      yield g.say(null, 'LUMEN DEVELOPMENT CORP — HEARTROOT EXTRACTION, PHASE 1. "We\'re Not Removing Nature. We\'re Relocating It To Somewhere Nicer (TBD)."');
    });
    thing(m, ['sign'], 30, 10, function* (g) {
      yield g.say(null, 'SAFETY BOARD: "_0_ DAYS SINCE THE GROUND MADE A NOISE." The zero has been rewritten many, many times.');
    });
    thing(m, ['noticeboard', 'sign'], 46, 10, function* (g) {
      yield g.say(null, 'A memo, pinned to the tunnel wall: "TO: ALL SITE STAFF. RE: The Humming. The humming is normal. Do not listen to the humming. Listening to the humming is not in your job description. —Dale, VP Compliance."');
      yield g.say(K, 'Mackenzie listened anyway. Somebody promote Mackenzie.');
    });
    thing(m, ['desk', 'picnic'], 20, 6, function* (g) {
      yield g.say(null, 'A folding desk with a thermos of very good coffee and a framed photo of Bellwether Park\'s fountain at sunrise. There\'s a handwritten note tucked in the frame:');
      yield g.say(null, '"Went down. Listened. It says ow." Below that, crossed out over and over: "Proceed at dawn." And below that, not crossed out, in shakier writing: "Proceed at dawn." —V.');
    });

    // hub before the boss
    m.phone(14, 4);
    rootBench(m, 18, 8);
    m.present(4, 21, 'feast', 'under.p_cut1');
    m.present(41, 21, 'pro_slingshot', 'under.p_cut2');
    m.present(21, 4, 'coffee', 'under.p_cut3');

    // the Excavator (overworld) + Victor
    m.npc('excavator_ow', 57, 13, {
      name: 'THE EXCAVATOR', ...(hasProp('excavator') ? { prop: 'excavator', propOpts: { flip: true } } : art('excavator')), dir: 'left', face: false, when: s => !s.flag('ch8.excavator'),
      talk: function* (g) { yield* excavatorScene(g); },
    });
    m.npc('excavator_parked', 57, 9, {
      name: 'THE EXCAVATOR', ...(hasProp('excavator') ? { prop: 'excavator' } : art('excavator')), dir: 'down', face: false, when: s => !!s.flag('ch8.excavator'),
      talk: function* (g) {
        yield g.say(null, 'THE EXCAVATOR is parked against the wall with its bucket folded in, like it\'s embarrassed. Its fuel gauge reads EMPTY. Its ideas gauge reads EMPTY.');
      },
    });
    m.npc('victor_cut', 54, 15, {
      name: 'Victor Lumen', look: VICTOR, dir: 'right', when: s => !!s.flag('ch8.excavator') && !s.flag('ch8.theow'),
      talk: function* (g) {
        yield g.say('Victor Lumen', 'Go on. I\'ll be right behind you. I\'m... going to walk. I haven\'t walked anywhere in a very long time.');
      },
    });
    m.trigger(46, 9, 1, 8, function* (g) { yield* excavatorScene(g); }, { when: s => !s.flag('ch8.excavator') });

    m.spawns([{ x: 2, y: 9, w: 30, h: 7 }, { x: 34, y: 17, w: 8, h: 4 }], [['capsule', 2], ['worm', 2], ['tendril', 3]], 4);

    // the bore cut straight through the old roots
    for (const x of [24, 33, 44, 51]) { P(m, ['root', 'stump'], x, 9, { w: 2, seed: x, solid: false, dy: -6 }); }
    m.check(44, 9, function* (g) {
      yield g.say(null, 'A root, sliced clean through where the tunnel cut it. The cut end is wet. It smells like a Christmas tree. It is still humming, very quietly.');
      yield g.say(H, 'They just... went right through it. Like it wasn\'t anything.');
    }, { w: 2 });
    m.npc('worker_quit', 34, 20, {
      name: 'Manny', look: { ...LOOK.worker, skin: 'a', hair: '#9a9a9a', hatColor: '#f2f2f2', shirt: '#3a8a6a' }, dir: 'up',
      talk: function* (g) {
        if (g.flag('ch8.excavator')) { yield g.say('Manny', 'Boss stopped the machine? Good. Good. I\'m going home. I\'m going to hug my tomato plants. I don\'t care who sees.'); return; }
        yield g.say('Manny', 'Manny. Twenty years on the crew. I put my lunchbox down on the tunnel floor this morning and it hummed at me. My lunchbox. HUMMED.');
        yield g.say('Manny', 'I quit. I\'m on break until I figure out how to quit officially. Mr. Lumen\'s up ahead in the big machine. Be careful. He\'s not mean. He\'s sad. Sad\'s worse.');
      },
    });
    m.npc('worm_cut', 9, 21, {
      name: 'Gus', ...art('earthworm', 'worm'), dir: 'right', wander: 1,
      talk: function* (g) { yield g.say('Gus', 'They cut my house in half. I live in the left half now. The right half is a "service corridor." I\'ve been paying rent on both. Out of habit.'); },
    });
    // the bore: crates, spools, stakes, a cable line, puddles
    P(m, ['crate'], 12, 12, { stack: 2 }); P(m, ['crate'], 30, 13); P(m, ['crate'], 44, 11, { stack: 2 });
    P(m, ['barrel'], 20, 11); P(m, ['barrel'], 21, 11, { dx: 4 }); P(m, ['barrel'], 50, 11);
    P(m, ['toolbox'], 26, 11); P(m, ['pallet', 'pallets'], 38, 11); P(m, ['sandbags'], 48, 15);
    for (const x of [6, 16, 27, 37, 47]) P(m, ['puddle'], x, 15, { size: 0.9, solid: false });
    for (let x = 3; x < 56; x += 2) P(m, ['papers', 'pebbles'], x, 14, { seed: x, solid: false, dy: 4 });
    m.check(30, 13, function* (g) { yield g.say(null, 'A Lumen crate: HEARTROOT EXTRACTION KIT. Contents: one very large shovel, one very small apology card (blank).'); });
    // the dead end beyond the machine
    P(m, ['drill'], 60, 9); P(m, ['conestack', 'cone'], 61, 16);
    P(m, ['crate'], 62, 15, { stack: 2 }); P(m, ['barrel'], 62, 8); P(m, ['toolbox'], 61, 13, { solid: false });
    thing(m, ['sign'], 58, 16, function* (g) {
      yield g.say(null, 'END OF BORE. BEYOND THIS POINT: "THE HEART." Somebody at Lumen thought that was a fun name for a dig site. It is not a fun name. It\'s just the name.');
    });
    // the natural pocket the bore cut through
    crystal(m, 3, 20, 0); crystal(m, 10, 19, 2); P(m, ['root'], 4, 18, { w: 2, seed: 7, solid: false });
    shroom(m, 2, 17, 1); shroom(m, 9, 21, 3); P(m, ['puddle'], 5, 18, { size: 1.1, solid: false }); P(m, ['pebbles'], 8, 17, { seed: 4, solid: false });
    stalag(m, 1, 21); P(m, ['lostpile'], 6, 20, { variant: 4, seed: 9, size: 0.7 });
    m.check(6, 20, function* (g) { yield g.say(null, 'A little pile of toys the bore turned up: a tin robot, three marbles, and a dinosaur with "PROPERTY OF DESMOND" written on its foot in marker.'); });
    critter(m, 'bat_cut', 7, 22, 'bat', 'Bat', ['Squeak. (They drilled straight through my living room. I\'m living in the kitchen now. It\'s fine. I don\'t cook.)']);
    wallDecor(m, 42, 0.14, ['root', 'root', 'pebble', 'stalag', 'item', 'puddle']);

    m.onEnter(function* (g) {
      if (!g.flag('under.cutIntro')) {
        g.set('under.cutIntro');
        yield g.say(null, 'The natural cave ends in a perfectly round, perfectly smooth tunnel. Lumen\'s bore. The walls have been cut so clean they shine.');
        yield g.say(null, 'Far ahead, something enormous is grinding against something old.');
        if (g.has('rootphone')) yield g.say(PARK, '...ow. ow. ow. he\'s here.');
        yield g.objective('Stop the machine at the end of the Cut.');
      }
    });
  },
});

function* excavatorScene(g) {
  if (g.flag('ch8.excavator')) return;
  yield g.music && g.music('none');
  yield g.say(null, 'The grinding stops. A yellow machine the size of a house swivels around on its treads. Up in the glass cab, in a perfect gray suit: Victor Lumen.');
  yield g.say('Victor Lumen', 'Ah. The turtle. And the squirrel, and the hedgehog, and the hamster from the news, and the duck. Of course it\'s you.');
  yield g.say('Victor Lumen', 'I came down last night. I sat by the big root, in the dark, with my coffee, and I listened.');
  yield g.say('Victor Lumen', 'It said "ow." All night. Very politely. Every time I so much as shifted my weight, it said "ow."');
  yield g.say(S, '...');
  yield g.say('Victor Lumen', 'I listened. It\'s worse when you listen. Groundwater, you can fix. A someone... you\'ve been hurting a someone for thirty years.');
  yield g.say('Victor Lumen', 'So I started the engine. If I finish it, it stops. If it stops, I never have to hear it again.');
  yield g.say(S, 'Four fountains... I saw them all. And the first one, under the pond. Five.');
  yield g.say(S, 'They cracked because the park was alive... Mr. Lumen. Not because you built them wrong.');
  yield g.say('Victor Lumen', 'That\'s very kind. Stand aside, please. I\'d like to be finished before I change my mind.');
  yield g.say(Q, 'It\'s HURTING. It\'s been saying "ow" for nine days! You HEARD it!');
  yield g.say('Victor Lumen', 'I hear a machine, little duck. My machine. It\'s very loud. I find that helps.');
  yield g.say(H, 'Everybody. Shells up, spines out, cheeks full. HERE WE GO.');
  const r = yield g.battle('excavator', { canRun: false, music: 'boss' });
  if (r !== 'win') return;
  g.set('ch8.excavator');
  g.npc('excavator_ow')?.hide?.();
  g.npc('excavator_parked')?.show?.();
  g.npc('victor_cut')?.show?.();
  yield g.wait(0.6);
  yield g.say(null, 'THE EXCAVATOR shudders, sighs a long hydraulic sigh, and goes still. The cab door creaks open.');
  yield g.say(null, 'Victor Lumen climbs down and sits on the tread. His suit is dusty. He doesn\'t seem to notice.');
  yield g.say('Victor Lumen', '...It\'s quiet. When the engine stops, it\'s so quiet.');
  yield g.say(null, 'In the quiet, through the wall, through the floor, through everyone: hmmmmmmm.');
  yield g.say('Victor Lumen', '...There it is.');
  yield g.say('Victor Lumen', 'All night I kept hoping that if I listened long enough, it would say something else. "It\'s fine." "Go ahead." Anything.');
  yield g.say(K, 'And?');
  yield g.say('Victor Lumen', 'It just kept saying the true thing. Over and over. Very politely. I could learn a lot from it.');
  yield g.say('Victor Lumen', 'Thirty years of building on top of it, and I never once knocked.');
  yield g.say(K, 'So knock.');
  yield g.say('Victor Lumen', 'Go. It\'s through there. I\'ll follow. I owe it an apology, and I\'d like to make it in person. ...I\'ll knock.');
  yield g.objective('Enter the Heartroot chamber at the end of the Cut.');
}

// ============================================================================
// under_heart — The Heartroot. Final boss: The Ow.
// ============================================================================
defineMap('under_heart', {
  name: 'The Heartroot', w: 40, h: 34, music: 'mystery', ambient: 'underground', bg: 'heartroot', dark: 0.6, ground: T.VOID,
  build(m) {
    m.ellipse(T.CAVE, 20, 15, 16, 12);
    m.ellipse(T.GLOW, 20, 13, 11, 8);
    m.path(T.CAVE, [[20, 25], [20, 33]], 3);
    m.ellipse(T.ROOTS, 20, 9, 6, 4);          // the knot itself
    m.path(T.ROOTS, [[14, 9], [6, 5]], 2); m.path(T.ROOTS, [[26, 9], [34, 4]], 2);
    m.path(T.ROOTS, [[15, 11], [7, 15]], 1); m.path(T.ROOTS, [[25, 11], [33, 15]], 1);
    m.path(T.ROOTS, [[20, 6], [20, 2]], 2);
    rim(m, 51);

    m.spawn('fromCut', 20, 30, 'up');
    m.start(20, 30, 'up');
    const back = m.warp(19, 33, 3, 1, 'under_cut', 'fromHeart');
    back.when = s => !s.flag('under.owAppeared') || !!s.flag('ch8.theow');
    back.blocked = function* (g) { yield g.say(S, 'Not now... It needs us.'); };

    P(m, ['heartroot', 'oak'], 20, 12, { glow: true });
    m.light(20, 10, 110, '#ffe0a0');
    m.light(20, 10, 60, '#a0ffd8');
    m.check(18, 13, function* (g) {
      if (g.flag('ch8.theow')) {
        yield g.say(null, 'The Heartroot glows warm gold. Where the drill bit in, there is a green shoot coming up out of the wound. That\'s Steven. Steven is doing great.');
        return;
      }
      yield g.say(null, 'The Heartroot. A knot of roots as big as a house, every tree and hedge and flowerbed in Bellwether growing out of it like veins from a heart.');
      yield g.say(null, 'Near the bottom, a raw pale gash where the drill went in. It is shaking.');
    }, { w: 5 });
    const shrooms = [[8, 18], [11, 22], [29, 22], [32, 18], [6, 12], [34, 11], [13, 5], [27, 5], [16, 24], [24, 24]];
    shrooms.forEach(([x, y], k) => shroom(m, x, y, k, k % 2 === 0));
    crystal(m, 5, 16, 0); crystal(m, 35, 16, 1); crystal(m, 10, 7, 2); crystal(m, 30, 7, 0);
    stalag(m, 8, 21); stalag(m, 32, 21); stalag(m, 5, 13); stalag(m, 35, 13);

    m.npc('theow', 20, 16, {
      name: 'The Ow', ...art('theow'), dir: 'down', face: false,
      when: s => !!s.flag('under.owAppeared') && !s.flag('ch8.theow'),
      talk: function* (g) { yield* owBattle(g); },
    });
    m.npc('victor_heart', 15, 24, {
      name: 'Victor Lumen', look: VICTOR, dir: 'up', when: s => !!s.flag('ch8.excavator'),
      talk: function* (g) {
        if (!g.flag('ch8.theow')) yield g.say('Victor Lumen', 'That... is what I\'ve been trying to dig out. It\'s been wearing the whole city like a costume. I suppose I taught it some of those costumes.');
        else yield g.say('Victor Lumen', 'I have to redesign everything. All of it. Isn\'t that wonderful?');
      },
    });

    m.trigger(9, 19, 22, 2, function* (g) { yield* owScene(g); }, { when: s => !!s.flag('ch8.excavator') && !s.flag('ch8.theow') && !s.flag('under.owAppeared') });

    m.present(6, 15, 'heartwood_polish', 'under.p_heart1');
    // the critters of the deep came to watch
    m.npc('heart_worm1', 9, 16, { name: 'Linda', ...art('earthworm', 'worm'), dir: 'right',
      talk: function* (g) { if (!g.flag('ch8.theow')) yield g.say('Linda', 'I followed you. I hope that\'s okay. I wanted to be here. Whatever happens. I don\'t have eyes, but I wanted to be here.'); else yield g.say('Linda', 'It\'s warm. The whole dirt is warm. Thank you.'); } });
    m.npc('heart_glow1', 31, 16, { name: 'Glowworms', ...art('glowworm'), dir: 'left',
      talk: function* (g) { if (!g.flag('ch8.theow')) yield g.say('Glowworms', 'We\'re keeping the lights on. It\'s the only thing we know how to do. We\'re doing it as hard as we can.'); else yield g.say('Glowworms', 'We can rest now. We\'re going to keep glowing anyway. Just for fun.'); } });
    m.npc('heart_mitten', 27, 23, { name: 'Mitts', ...art('mitten'), dir: 'up', when: s => !!s.flag('under.kites'),
      talk: function* (g) { yield g.say('Mitts', 'The Lost & Found closed early. Everybody wanted to see. First time any of us ever went looking for something, instead of waiting to be found.'); } });
    m.npc('heart_kite', 12, 22, { name: 'Skye', ...art('kite'), dir: 'right', wander: 1, when: s => !!s.flag('lf.kite'),
      talk: function* (g) { yield g.say('Skye', 'Whatever you do in there... do it gently. It\'s been let go of, too. It knows how that feels.'); } });
    // the south bowl: an offering pile, critters, a root arch over the way in
    P(m, ['lostpile', 'leafpile'], 24, 23, { variant: 4, seed: 77, size: 0.6, solid: false });
    m.check(24, 23, function* (g) {
      yield g.say(null, 'A little pile of things left for the Heartroot: acorns, a bottle cap, a marble, a dog biscuit, a drawing of a tree in crayon. Animals have been leaving gifts down here for a long time.');
      yield g.say(H, '...Somebody left an acorn. A good one. They didn\'t even name it. ...That\'s so generous.');
    });
    critter(m, 'owl_heart', 7, 18, 'owl', 'Old Owl', (g) => g.flag('ch8.theow') ? 'Hoo. Listen to it now. It\'s humming in a major key. I\'ve been down here two hundred years and I\'ve never heard it in a major key.' : 'Hoo. I\'ve lived down here since the oak was an acorn. It used to hum lullabies. Lately it hums like someone pacing a hallway at 3 AM.', { wander: 0 });
    critter(m, 'mouse_heart', 33, 18, 'mouse', 'Pilgrim Mouse', ['I walked here from the Lost & Found to leave a crumb at the big root. It\'s a tradition. I started it this morning. Tradition has to start somewhere.'], { wander: 1 });
    critter(m, 'moth_heart', 13, 25, 'butterfly_big', 'Cave Moth', ['...the light... the big root... it\'s the biggest lamp I have ever seen. I could look at it forever. I might.'], { wander: 2 });
    critter(m, 'bat_heart', 27, 25, 'bat', 'Bat', (g) => g.flag('ch8.theow') ? 'Squeak. (It\'s humming a different song now. Major key. You can\'t hear it, it\'s a frequency thing. Trust me. It\'s a banger.)' : 'Squeak. (Be gentle with it. It\'s been crying in a frequency only bats and roots can hear. Bats have been crying too. Out of sympathy.)');
    P(m, ['root'], 17, 29, { w: 2, seed: 3, solid: false }); P(m, ['root'], 21, 29, { w: 2, seed: 9, solid: false });
    crystal(m, 18, 31, 0); crystal(m, 22, 32, 1);
    wallDecor(m, 52, 0.22, ['crystal', 'root', 'shroom', 'stalag', 'pebble', 'crystal']);

    m.onEnter(function* (g) {
      if (!g.flag('ch8.theow')) { yield g.music('mystery'); yield g.music('heartroot'); }
      if (!g.flag('under.heartIntro')) {
        g.set('under.heartIntro');
        yield g.say(null, 'The tunnel opens into a cathedral of roots. The floor glows. The air hums so deep you feel it in your teeth.');
        yield g.say(H, 'Oh.');
        yield g.say(H, 'Oh, it\'s BEAUTIFUL.');
        yield g.objective('Go to the Heartroot.');
      } else if (g.flag('under.owAppeared') && !g.flag('ch8.theow')) {
        yield g.objective('Listen to The Ow.');
      }
    });
  },
});

function* owScene(g) {
  g.set('under.owAppeared');
  yield g.say(null, 'As the party steps closer, the hum stops.');
  yield g.wait(0.8);
  yield g.shake(0.6);
  yield g.say(null, 'Something pulls itself up out of the wound in the Heartroot. It is made of dirt and root and fear, and it is wearing everything it ever saw.');
  g.npc('theow')?.show?.();
  yield g.flash();
  yield g.say(null, 'A bottle-cap crown, like Gerald\'s. A police cap, like Grumble\'s. A union card on a lanyard. A clipboard. A hard hat. A sash that says SOVEREIGN. A badge that says COMPLIANCE.');
  yield g.say('The Ow', 'OW. OW. NOBODY LEAVES. FORM 27B/6 REQUIRED. BY ORDER OF THE CROWN. THIS LAWN IS IN VIOLATION. SYNERGY. OW.');
  yield g.say(K, 'It\'s doing all of them. It\'s doing every bit we fought, all at once.');
  yield g.say(Q, 'That\'s how it learned to protect itself. From watching. From watching all of us.');
  yield g.say(I, 'Okay, but can we just bonk it? I\'m asking for everybody. Somebody had to ask.');
  yield g.say(S, '...No.');
  yield g.say(S, 'You can\'t bonk a feeling... Pip.');
  yield g.wait(0.4);
  yield g.say(S, 'Everybody up there has been talking at it. For nine days. Shouting. Drilling. Filling out forms.');
  yield g.say(S, 'Nobody has just... listened.');
  if (g.learn) {
    const had = g.state.member('shelly')?.skills.includes('listen');
    yield g.learn('shelly', 'listen');
    if (!had) { g.sfx && g.sfx('levelup'); yield g.say(null, 'Shelly learned Listen!'); }
  } else {
    const sh = g.state.member('shelly');
    if (sh && !sh.skills.includes('listen')) sh.skills.push('listen');
    yield g.say(null, 'Shelly learned Listen!');
  }
  yield g.say(null, '(Hitting The Ow won\'t help. Use Shelly\'s Listen.)');
  yield g.objective('Listen to The Ow.');
  yield* owBattle(g);
}

function* owBattle(g) {
  if (g.flag('ch8.theow')) return;
  const sh = g.state.member('shelly');
  if (sh && !sh.skills.includes('listen')) {
    if (g.learn) yield g.learn('shelly', 'listen'); else sh.skills.push('listen');
  }
  const r = yield g.battle('theow', { canRun: false, music: 'final' });
  if (r !== 'win') return;
  g.set('ch8.theow');
  g.npc('theow')?.hide?.();
  yield* heartHeals(g);
}

function* heartHeals(g) {
  yield g.wait(0.6);
  yield g.say(null, 'The Ow sits down. It takes off the crown. Then the cap. Then the clipboard, the hard hat, the union card, the sash, the badge, one by one, and sets them in a careful little pile.');
  yield g.say(null, 'Without them it is very small. About the size of a turtle.');
  yield g.say(PARK, '...you heard me.');
  yield g.say(S, 'We heard you.');
  yield g.say(PARK, '...it hurt. and nobody... and i got so scared. and i didn\'t know how to say it. so i said it like them.');
  yield g.say(Q, 'You held on. All this time. ...Me too.');
  yield g.say(PARK, '...what happens now? the hole is still there. they\'ll come back. there will always be more drills.');
  yield g.say(null, 'Nobody has an answer. The hum goes thin and anxious again.');
  yield g.wait(0.8);
  yield g.say(H, '...I know.');
  yield g.say(H, 'I know what it needs. It doesn\'t need a guard. It doesn\'t need a king, or a union, or a permit. It needs a future.');
  yield g.say(H, 'It needs something growing that\'s going to be here after all of us.');
  yield g.say(null, 'Hazel reaches into her cheek pouch, very slowly, and takes out Steven.');
  yield g.say(K, 'Hazel. That\'s Steven.');
  yield g.say(H, 'I know who it is, Spike.');
  if (g.flag('lf.gary')) {
    yield g.wait(0.6);
    yield g.say(H, 'Ever since Gary, I\'ve been holding on to Steven so tight. So tight. So I\'d never lose anybody again.');
    yield g.wait(0.6);
    yield g.say(H, 'But you don\'t lose something if you give it to somebody. That\'s different. That\'s the opposite.');
  } else {
    yield g.wait(0.6);
    yield g.say(H, 'I had an acorn before Steven. Gary. I lost him, years ago. I\'ve been holding Steven so tight ever since.');
    yield g.say(H, 'But you don\'t lose something if you give it to somebody. That\'s different. That\'s the opposite.');
  }
  yield g.say(H, '...Steven. You were always my reserve acorn. The one I didn\'t eat. The one for later.');
  yield g.say(H, 'This is later.');
  yield g.wait(0.5);
  yield g.say(null, 'Hazel digs a small hole at the edge of the wound, right in the soft dirt where the drill went in. She puts Steven inside. She pats the dirt down twice.');
  if (g.has('steven')) g.take('steven');
  yield g.wait(0.6);
  g.sfx && g.sfx('heal');
  yield g.flash();
  yield g.say(null, 'Gold light runs out of the Heartroot along every root at once — through the floor, through the walls, up, up, toward the surface.');
  yield g.say(null, 'Up above, the Old Oak shivers. Every hedge in Green Shire stands up a little straighter. Every sprinkler stops mid-citation. The fountain\'s crack seals with a soft click. Geese stop honking. Pigeons stop picketing. Gnomes look at their picket signs and think about their lawns.');
  yield g.say(PARK, '...oh. ...thank you.');
  yield g.say(PARK, '...good morning.');
  yield g.wait(0.6);
  if (g.flag('ch8.excavator')) {
    yield g.say('Victor Lumen', '...I\'m sorry. I\'m so sorry. I thought you were in the way. You were the whole point.');
    yield g.say(PARK, '...that\'s okay. you can keep the elevator.');
  }
  yield g.say(I, 'So we... won? By listening? I didn\'t know you could win by listening. Nobody tells you that!');
  yield g.say(S, 'It\'s not a secret... Pip. It\'s just quiet.');
  g.set('ch8.done');
  g.heal && g.heal();
  yield g.fade('out', 0.9);
  const card = blackOn(g);
  yield g.say(null, 'For the first time in nine days, Bellwether Park was not saying "ow." Above the Heartroot, beside the Old Oak, a small green shoot pushed up through the grass and looked around.');
  yield g.say(null, 'Up top, it was Bellwether Day. It was going to be a nice one. Eventually.');
  yield g.warp('parade', 'start');
  blackOff(g, card);
  yield g.fade('in', 0.6);
}
