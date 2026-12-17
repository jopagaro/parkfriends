// Lumen Site 1 — set dressing: crowds, critters, clutter and examine-text for the outdoor map.
// Called from construction.js build(). Everything here is ambient; story beats live in construction.js.
import { T } from '../art/terrain.js';
import { P, scatter, talkBy, stage, line, LOOK } from './construction_kit.js';

const VEST = { accent: '#ff8a1e', accentStyle: 'vest' };
const worker = (o) => ({ skin: 'a', hair: '#5a3a2a', hairStyle: 'short', hat: 'hardhat', hatColor: '#f2c230', shirt: '#6a8ab0', pants: '#3a3a4a', ...VEST, ...o });
const garden = s => s.flag('ch8.done');
const preGarden = s => !s.flag('ch8.done');

function* say(g, text) { yield g.say(null, text); }
const chk = (m, x, y, text, o) => m.check(x, y, function* (g) { yield* say(g, typeof text === 'function' ? text(g) : text); }, o);

export function dressConstruction(m) {
  // ================================================================ NW: the excavator field
  P(m, ['pallet'], 5, 13); P(m, ['crate'], 6, 13, { stack: 2 });
  chk(m, 5, 13, 'Pallets and crates stenciled LUMEN — FRAGILE — THIS WAY UP. Every one is upside down.', { w: 2 });
  P(m, ['pipes'], 10, 18, { color: '#a8a4b8' });
  P(m, ['toolbox'], 13, 16, { color: '#e84a3a' }); P(m, ['bucket'], 14, 16);
  chk(m, 13, 16, 'A toolbox. Inside: a hammer, a tape measure, and a laminated card that says "YOU\'RE DOING GREAT." — B.O.');
  P(m, ['conestack'], 20, 13);
  P(m, ['barrel'], 24, 17, { color: '#3a7ae0' }); P(m, ['barrel'], 25, 17, { color: '#3a7ae0' });
  chk(m, 24, 17, ['Two blue barrels. The labels say DEFINITELY NOT PARK WATER.', 'Someone has added, in pen: "(it is a little bit park water)."'], { w: 2 });
  P(m, ['ladder'], 26, 13);
  chk(m, 26, 13, 'A ladder leaning against nothing. It goes up to nowhere. It is, technically, safe.');
  P(m, ['logs', 'log'], 19, 5); P(m, ['log'], 19, 5, { dy: -6, solid: false }); P(m, ['log'], 20, 4, { dy: -2 });
  P(m, ['sign'], 21, 5, { face: '#fff2b0' });
  chk(m, 21, 5, 'LUMBER. DO NOT CLIMB THE LUMBER. DO NOT CLIMB THE LUMBER AND YELL "KING OF THE LUMBER." THIS MEANS YOU, THEO.');
  P(m, ['sign'], 4, 5, { face: '#fff2b0' });
  chk(m, 4, 5, 'THIS AREA IS UNDER CONSTRUCTION. (So are we all. — B.O.)');
  P(m, ['tent'], 24, 19, { color: '#f28a1e' }); P(m, ['cooler'], 26, 19, { color: '#3a7ae0' });
  chk(m, 26, 19, 'A cooler under the shade tent. Inside: forty juice boxes and one sad apple. Nobody touches the apple. The apple is a test.');
  P(m, ['puddle'], 6, 17, { size: 1.2 });
  P(m, ['streetlight', 'lamp'], 13, 5);
  m.npc('marty', 7, 15, { look: worker({ skin: 'c', hair: '#2a1a14', beard: 'stache', hatColor: '#f2c230' }), dir: 'right',
    talk: talkBy('Marty', ['It\'s an EXCAVATOR.', 'Lorne keeps calling it a "digger." "Digger" is what you call it when you\'re five. Or Lorne.'],
      'Lorne and I agreed to call it "the big scoop." We compromised. We both hate it. That\'s how you know it\'s fair.',
      'There\'s a little hand trowel in the garden. Lorne calls it a "mini digger." ...I\'ve let it go. I\'ve grown.') });
  m.npc('lorne', 9, 15, { look: worker({ skin: 'a', hair: '#c88a4a', hairStyle: 'wild', hatColor: '#f4f4f0', shirt: '#a85a3a' }), dir: 'left',
    talk: talkBy('Lorne', ['Marty says it\'s an "excavator." Look at it. It digs. It\'s a digger.', 'You don\'t call a dog a "barker." ...Wait. That\'s my point. That\'s my point exactly. I\'m right.'],
      '"The big scoop." Marty\'s idea. I hate it so much I\'ve started saying it on purpose. Big scoop. Big scoop.',
      'Mini digger. He let me have it. I didn\'t know what to do with winning. Some days I call it a trowel, just to see his face.') });
  m.npc('theo', 16, 16, { look: worker({ kid: false, hair: '#e8c868', hatColor: '#f2f2f2', shirt: '#5ab0d0', backpack: '#e84a52' }), dir: 'down', wander: 3,
    talk: talkBy('Theo (New Guy)', ['Hi!! First day! Bernie gave me a hat and said "go do construction."', 'I\'ve been walking in a circle for an hour. It\'s a very professional circle.'],
      ['Second day! Paid Wildlife Delay! Is construction always like this??', 'I told my mom I build towers now. I have built zero towers. I have been paid to look at a duck.'],
      'Garden crew! I told my mom I run a farm now. I have grown one bean. She has a photo of the bean on the fridge.') });
  m.npc('crow_nw', 18, 17, { critter: 'crow', dir: 'left', wander: 2,
    talk: function* (g) { yield* say(g, g.random(['A crow. It is holding a bolt. It will not be giving you the bolt.', 'The crow looks at your hard hat. Then at its own head. It seems to be making a decision about hats.'])); } });
  m.npc('sully', 22, 12, { look: worker({ skin: 'b', hair: '#3a2a1a', beard: 'full', hatColor: '#3a7ae0', shirt: '#4a6a4a' }), dir: 'down',
    talk: talkBy('Sully', ['Zzz... five more minutes... Article 9... Section 7... the Nap...', '(Deb says it\'s in the contract. It is not in the contract. Deb says that\'s between Sully and the contract.)'],
      'Zzz... Wildlife Delay... best day... zzz... ducky...',
      ['Zzz...', '(He\'s asleep in a garden bed now. A bean plant has started climbing his boot. Nobody wants to wake either of them.)']) });

  // ================================================================ N-centre: Lumen truck, surveyors, consultants
  P(m, ['pickup'], 42, 6, { color: '#f4f4f4', logo: true });
  m.check(40, 5, function* (g) {
    yield* say(g, ['A white pickup. LUMEN DEVELOPMENT on the door.', 'There are feathers stuck in the grille. White ones. A couple with a little blue on the tip.']);
    if (!g.flag('ch6.quackFound')) {
      yield* line(g, 'hazel', '...That\'s the truck. That\'s the truck that chased her. Shelly. SHELLY.');
      yield g.say('Shelly', 'I know. Breathe, Hazel.');
    } else yield* line(g, 'quack', 'I don\'t like that truck. ...I\'m going to stand on the other side of you.');
  }, { w: 4 });
  P(m, ['dirtpile'], 48, 7, { seed: 17 });
  m.npc('kenji', 46, 9, { look: worker({ skin: 'b', hair: '#1a1a1a', glasses: true, hatColor: '#f4f4f0', shirt: '#c8b890' }), dir: 'right',
    talk: talkBy('Kenji (Survey)', ['This dirt pile was nine feet tall this morning. Now it\'s nine feet two inches.', 'Ola thinks someone\'s adding dirt. I think the dirt is adding itself. Nobody likes my theory.'],
      'The pile shrank two inches the second the duck came out. Like it had been holding its breath. Ola won\'t talk about it. Ola is holding hers.',
      'The pile\'s gone. They used it for the garden. I miss it. Ola says that\'s normal. Ola misses it more.') });
  m.npc('ola', 50, 9, { look: worker({ skin: 'c', hair: '#2a1a14', hairStyle: 'bun', hatColor: '#f4f4f0', shirt: '#c8b890' }), dir: 'left',
    talk: talkBy('Ola (Survey)', ['Kenji thinks the dirt is growing. Dirt doesn\'t grow. Things grow IN dirt.', '...I\'ve started measuring it twice.'],
      ['I\'m not talking about the pile.', '...Two inches. I measured it with Kenji\'s tape while he was at lunch. I put the tape back exactly how he leaves it. He can never know.'],
      'I made a little sign where the pile used to be. HERE LIES THE PILE. Bernie laminated it.') });
  P(m, ['umbrellatable', 'cafetable'], 40, 11, { color: '#3a6ab8' });
  m.npc('preston', 38, 11, { look: { skin: 'a', hair: '#8a5a3a', hairStyle: 'short', shirt: '#2a2a3a', pants: '#2a2a3a', coat: true, hat: 'hardhat', hatColor: '#f4f4f0', ...VEST }, dir: 'right',
    talk: talkBy('Preston (Lumen Strategy)', ['We\'re from Lumen Strategy. We\'re here to optimize the hole.', 'Whitley\'s metrics say the hole is twelve percent under-leveraged. I\'ve never been so excited about a hole.'],
      g => stage(g) === 5 ? 'Victor went down the shaft without a deck. No slides. Nothing. Whitley is beside herself. I\'m beside Whitley.' : 'The hole has been paused. That\'s fine. We pivot. We\'ve pivoted four times since lunch. I\'m dizzy.',
      'We\'ve rebranded as garden consultants. We\'ve optimized one tomato. It\'s the same tomato. It\'s thriving.') });
  m.npc('whitley', 42, 11, { look: { skin: 'd', hair: '#e8d8a8', hairStyle: 'long', glasses: true, shirt: '#3a3a4a', pants: '#2a2a3a', coat: true, hat: 'hardhat', hatColor: '#f4f4f0', ...VEST }, dir: 'left',
    talk: talkBy('Whitley (Lumen Strategy)', ['Preston wants to call it "the opportunity." I want "the pit."', 'We A/B tested it with the workers. The workers call it "the hole." The workers are winning.'],
      'A duck walked out of a warehouse holding a glowing rock and Preston asked it for a quick sync. The duck said no. The duck was right.',
      'Preston wants to call the garden \"a green opportunity.\" I want \"the yield zone.\" The garden club calls it \"the garden.\" The garden club is winning.') });
  P(m, ['pallets', 'pallet'], 38, 14); P(m, ['crate'], 39, 14);
  P(m, ['pipes'], 40, 19, { color: '#a85a3a' });
  chk(m, 39, 18, 'Rebar, rusting in a polite stack. A tag reads: FOUNDATION — BELLWETHER HEIGHTS — PHASE 1 OF 9.', { w: 3 });
  P(m, ['sandbags'], 50, 13); P(m, ['sandbags'], 52, 13);
  P(m, ['barrel'], 54, 18, { color: '#f2a23a' }); P(m, ['crate'], 55, 18);
  P(m, ['crate'], 52, 9, { stack: 2 }); P(m, ['crate'], 53, 9); P(m, ['barrel'], 54, 9, { color: '#e84a3a' });
  P(m, ['puddle'], 53, 11, { size: 1.4 });
  P(m, ['sign'], 55, 11, { face: '#d0f0ff' });
  chk(m, 55, 11, 'NO SWIMMING. NO DIVING. NO ASKING WHY THERE IS A SIGN. — B.O.');
  m.npc('bo', 40, 16, { look: worker({ skin: 'c', hair: '#1a1a1a', hairStyle: 'bald', beard: 'goatee', shirt: '#e86a3a' }), dir: 'right', wander: 1,
    talk: talkBy('Bo (Hauling)', ['DEE! LEFT! YOUR left! ...MY left?', 'Dee and I have been carrying one plank since 9 AM. She has one end. I have the other end. We are both in charge.'],
      'Dee and I put the plank down for the Wildlife Delay. It felt wrong. We\'re going to pick it back up after. Out of respect.',
      'The plank is a garden bench now. Dee sits on one end. I sit on the other end. We\'re both in charge.') });
  m.npc('dee', 52, 16, { look: worker({ skin: 'b', hair: '#6a3a2a', hairStyle: 'long', hatColor: '#f4f4f0', shirt: '#4a8ad0' }), dir: 'left', wander: 1,
    talk: talkBy('Dee (Hauling)', ['BO! I SAID LEFT! ...Hi. Sorry.', 'The plank is somewhere between us. Spiritually. We put it down an hour ago. Nobody wants to be the one to say it.'],
      'Bo keeps patting the plank. He says it\'s "a team member." He\'s not wrong. It\'s been here longer than Theo.',
      'Bo and I share the plank bench. We still argue about which end is the front. It\'s a bench. It doesn\'t have a front. Mine\'s the front.') });

  // ================================================================ centre: foundation slab -> garden
  m.rect(T.CONCRETE, 23, 27, 10, 7);
  P(m, ['barrier'], 24, 26, { when: preGarden }); P(m, ['barrier'], 31, 26, { when: preGarden });
  for (let x = 23; x <= 32; x += 3) P(m, ['cone'], x, 35, { solid: false });
  P(m, ['sign'], 22, 27, { face: '#fff2b0' });
  chk(m, 22, 27, g => garden(g) ? 'COMMUNITY GARDEN. PLEASE WALK ON THE PATHS. PLEASE ALSO WALK OFF THEM SOMETIMES. — B.O.'
    : ['WET CEMENT. DO NOT WRITE YOUR NAME.', 'Somebody has written their name anyway. It is a paw print. It is extremely small.']);
  chk(m, 27, 31, g => garden(g) ? 'Raised beds, freshly turned. Hand-lettered tags: TOMATO. BEAN. BEAN (AGAIN). "STEVEN\'S COUSIN" (an acorn).'
    : 'The cement has a row of tiny paw prints across it. They walk to the middle, stop, turn around, and walk back. Somebody changed their mind.');
  // formwork lumber + tools on the slab
  P(m, ['log'], 24, 28, { when: preGarden, solid: false }); P(m, ['log'], 31, 28, { when: preGarden, solid: false });
  P(m, ['log'], 24, 33, { when: preGarden, solid: false }); P(m, ['log'], 31, 33, { when: preGarden, solid: false });
  P(m, ['toolbox'], 26, 32, { when: preGarden, color: '#f2c230' }); P(m, ['bucket'], 30, 31, { when: preGarden });
  P(m, ['pipes'], 29, 28, { when: preGarden, color: '#a85a3a', solid: false });
  P(m, ['sandbags'], 25, 30, { when: preGarden });
  chk(m, 29, 27, 'Rebar for the foundation of BELLWETHER HEIGHTS, TOWER A. Somebody has bent one piece into the shape of a heart. Then bent it back. Then bent it again.', { when: preGarden });
  P(m, ['hose'], 36, 30, { color: '#4ab84a' });
  P(m, ['bucket'], 35, 31); P(m, ['bucket'], 36, 32, { kind: 'mop' });
  for (const [gx, gy] of [[24, 28], [27, 28], [30, 28], [24, 31], [30, 31]]) P(m, ['gardenbed', 'flowers'], gx, gy, { when: garden, seed: gx * 3 + gy });
  for (const [gx, gy] of [[23, 33], [32, 33], [28, 27]]) P(m, ['sunflower', 'flowers'], gx, gy, { when: garden });
  P(m, ['birdbath'], 33, 29, { when: garden });
  m.npc('nguyen', 28, 30, { look: { skin: 'b', hair: '#1a1a1a', hairStyle: 'short', glasses: true, shirt: '#e8e4ee', pants: '#3a3a5a', hat: 'hardhat', hatColor: '#f4f4f0', accent: '#3a6ab8', accentStyle: 'badge' }, dir: 'down', wander: 2, when: preGarden,
    talk: talkBy('Inspector Nguyen (City)', ['City Building Inspector. I\'m here to inspect. Nobody told me what.', 'So far I\'ve inspected a cone. It passed. It was a very good cone.'],
      ['I\'ve cited Lumen for an undisclosed shaft, an undisclosed duck, and an undisclosed floor that says "please."', 'The city doesn\'t have a form for the floor one. I\'m writing it in the margins. The margins are getting crowded.'], '') });
  m.npc('rex_garden', 26, 31, { look: { ...LOOK.rex, hat: 'sunhat', hatColor: '#d8c08a', accent: '#ff8a1e', accentStyle: 'vest', apron: '#4a8a4a' }, dir: 'down', wander: 1, when: garden,
    talk: function* (g) {
      yield g.say('Rex (Community Service)', ['Community service. Garden club, four hours a day. I asked for eight. They said that\'s not how a sentence works.',
        'Thirty years I dug holes in this ground. Now I put things in them. You build a thing and the thing is there. Kids drop ice cream on it. I forgot that was the point.']);
      if (g.random([0, 1])) yield g.say('Rex (Community Service)', 'Mrs. Odell says my tomatoes are "aggressive." She didn\'t mean it as a compliment. I\'m taking it as one.');
    } });
  m.npc('gardener', 28, 30, { look: { skin: 'c', hair: '#e8e8e8', hairStyle: 'bun', old: true, apron: '#4a8a4a', shirt: '#e8c868', pants: '#5a4a3a', hat: 'ranger', hatColor: '#c8a86a' }, dir: 'down', wander: 2, when: garden,
    talk: function* (g) { yield g.say('Mrs. Odell (Garden Club)', ['This was going to be a parking garage, you know. Then a tower. Then a "lifestyle plaza."', 'Now it\'s beans. Same number of cars as before: none. Much better beans.']); } });

  // ================================================================ west: break area & supply
  P(m, ['sign'], 10, 26, { face: '#ffe0a0' });
  chk(m, 10, 26, ['LOCAL 40 STANDS WITH GNOME LOCAL 9 AND ROOFTOP FLOCK LOCAL 212.', 'WE DO NOT KNOW WHAT LOCALS 1 THROUGH 8 ARE DOING.']);
  P(m, ['vending'], 10, 28, { color: '#c84a3a' });
  chk(m, 10, 28, ['Break room vending machine. SOLD OUT of everything except one bag of pretzels that has been there since 2019.', 'Nobody will take the last pretzels. It\'s a standoff. It\'s been a standoff for years.']);
  P(m, ['umbrellatable', 'cafetable'], 6, 35, { color: '#e84a3a' });
  m.npc('nadia', 8, 35, { look: worker({ skin: 'd', hair: '#a83a2a', hairStyle: 'long', hatColor: '#4ab84a', shirt: '#7a4a9a' }), dir: 'left',
    talk: talkBy('Nadia', ['Sully\'s been asleep since the 10:15. Deb says the 10:15 is a break. Sully says the 10:15 is a lifestyle.', 'I\'m eating his pudding. It\'s in the contract. It isn\'t.'],
      'Paid delay. I brought a book. It\'s about a lighthouse keeper who never leaves his lighthouse. Reminds me of Lou.',
      'Sully naps in the bean rows now. I still eat his pudding. Same crime. Much nicer view.') });
  m.npc('sparrow_w', 11, 33, { critter: 'sparrow', dir: 'left', wander: 2, talk: function* (g) { yield* say(g, 'A sparrow working the picnic table for crumbs, seat by seat, like a waiter who has stopped expecting tips.'); } });
  P(m, ['crate'], 3, 43, { stack: 2 }); P(m, ['crate'], 11, 43); P(m, ['pallet'], 11, 44);
  P(m, ['toolbox'], 6, 45, { color: '#3a7ae0' });
  chk(m, 6, 45, 'A toolbox full of wrenches, each one labeled with a name: DEB. DEB. DEB. DEB. DEB. "not deb (gary)".');
  P(m, ['barrel'], 16, 40, { color: '#f2a23a' }); P(m, ['barrel'], 17, 40, { color: '#e84a3a' });
  P(m, ['log'], 17, 44); P(m, ['log'], 17, 44, { dy: -6, solid: false });
  m.npc('cat_sw', 14, 47, { critter: 'cat_orange', dir: 'left', wander: 2,
    talk: function* (g) { yield* say(g, g.random(['An orange site cat. It has a tiny reflective collar. It is the most safety-compliant creature here.', 'The cat sits in a hard hat that fell off a shelf. It fits perfectly. It is the only one it fits perfectly.'])); } });

  // ================================================================ food court
  P(m, ['stringlights'], 27, 44, { w: 7, dx: -8, dy: -14 });
  P(m, ['picnic'], 28, 50);
  P(m, ['bin', 'trashcan'], 36, 46);
  m.npc('tasha', 27, 47, { look: worker({ skin: 'c', hair: '#2a1a14', hairStyle: 'bun', hatColor: '#f2c230', shirt: '#4a8a5a' }), dir: 'right',
    talk: talkBy('Tasha', ['Ronnie has been in front of me in this line for twenty minutes. It\'s a five-item menu.', 'He just has to point. Ronnie. Point.'],
      'Ronnie decided. He got the calzone. Then he got another calzone. The Wildlife Delay does things to a man.',
      'Ronnie and I run the garden lunch rotation now. He still can\'t decide. Now it\'s "tomato or other tomato."') });
  m.npc('ronnie', 29, 47, { look: worker({ skin: 'a', hair: '#7a5a3a', beard: 'full', hatColor: '#e84a3a', shirt: '#5a5a7a' }), dir: 'up',
    talk: talkBy('Ronnie', ['Calzone or burrito. Calzone. Or. Burrito.', 'Tasha says just pick. Tasha doesn\'t understand. Lunch is the only decision I make all day that\'s mine.'],
      'Two calzones. I\'ve never felt so free.', 'Tomato or other tomato. ...Other tomato. No. Tomato.') });
  m.npc('crow_food', 34, 50, { critter: 'crow', dir: 'left', wander: 1, talk: function* (g) { yield* say(g, 'A crow, staring at Ronnie\'s lunch with the patience of a crow that has seen Ronnie decide before.'); } });

  // ================================================================ east-centre: porta-potty queue
  m.npc('lyle', 52, 32, { look: worker({ skin: 'a', hair: '#3a2a1a', hatColor: '#3a7ae0', shirt: '#a8a8b8' }), dir: 'right',
    talk: talkBy('Lyle', ['I\'ve been waiting for this porta-potty since Tuesday.', 'Whoever\'s in there says "occupied" every time I knock. Same voice. Same tone. I\'ve started to respect it.'],
      'Still waiting. The Voice says it\'s staying through the Wildlife Delay. I said that\'s fair. It said "thank you, Lyle." It knows my name now.',
      'The Voice left a note. "Gone to the parade." I went in. It was... very clean. Spotless. I don\'t know who the Voice was. I think about them a lot.') });
  P(m, ['conestack'], 50, 33);
  P(m, ['barrel'], 47, 33, { color: '#3a7ae0' });
  m.npc('crow_e', 50, 27, { critter: 'crow', dir: 'right', wander: 2, talk: function* (g) { yield* say(g, 'A crow inspecting a bolt. It finds the bolt satisfactory. It files the bolt away somewhere you\'ll never find.'); } });
  P(m, ['streetlight', 'lamp'], 46, 21); P(m, ['streetlight', 'lamp'], 36, 21);

  // ================================================================ warehouse front
  P(m, ['korvac_crate', 'crate'], 40, 45, { stack: 2 }); P(m, ['pallet'], 41, 45);
  P(m, ['korvac_crate', 'crate'], 51, 44, { w: 1 }); P(m, ['korvac_crate', 'crate'], 52, 44, { w: 1, stack: 2 });
  chk(m, 51, 44, 'Crates of KORVAC KRISPS waiting by the loading door. "Just Go Along With It." Even the crates look agreeable.', { w: 2 });
  P(m, ['cart'], 48, 45);
  P(m, ['dumpster'], 54, 42);
  chk(m, 54, 42, 'A dumpster behind Warehouse B. On top, someone has left a neat little pile of bread crusts, like an offering.');
  m.npc('doug', 47, 46, { look: worker({ skin: 'c', hair: '#3a2a1a', beard: 'stache', hatColor: '#f2c230', shirt: '#3a5a8a' }), dir: 'left',
    talk: talkBy('Duane (Forklift)', ['I\'m a forklift operator. My forklift is in Warehouse B. Nobody\'s allowed in Warehouse B because of the duck.', 'So I\'m operating this cart. Spiritually, it\'s a forklift. Don\'t tell it.'],
      'Got my forklift back. The duck left a bread crust on the seat. I\'m keeping it. It\'s on the dash.',
      'Forklift\'s hauling soil for the garden now. Slowly. On purpose. You don\'t rush a forklift full of worms.') });
  m.npc('dust_out', 38, 47, { enemyArt: 'dustbunny', dir: 'right', wander: 1,
    talk: function* (g) { yield* say(g, '...fff. A dust bunny that escaped from Warehouse B. It rolls toward the door, then away, then toward. It can\'t decide either.'); } });

  // ================================================================ SE: site office surroundings
  P(m, ['pipes'], 60, 40);
  P(m, ['pallets', 'pallet'], 70, 41);
  P(m, ['barrel'], 59, 45, { color: '#3a7ae0' }); P(m, ['barrel'], 60, 45, { color: '#3a7ae0' });
  P(m, ['conestack'], 70, 45);
  P(m, ['cooler'], 62, 46, { color: '#e84a3a' });
  P(m, ['papers'], 68, 43, { seed: 4 });
  chk(m, 68, 43, g => stage(g) >= 4 ? 'A clipboard. TOMORROW: "GROUNDBREAKING" — crossed out. Written over it: "WILDLIFE DELAY (PAID)". Underlined three times.'
    : ['A clipboard: TOMORROW — 9:00 BELLWETHER DAY PARADE — 10:00 GROUNDBREAKING (MR. LUMEN, GOLD SHOVEL) — 10:05 BIG SHOVEL — 10:10 EVERYTHING.', 'At the bottom, in Rex\'s handwriting: "sleep???"']);
  P(m, ['flagpole'], 71, 40, { colors: ['#3a6ab8', '#f4f4f4', '#c8a040'] });
  chk(m, 71, 40, g => stage(g) >= 6 ? 'The Lumen flag has been replaced with a dish towel with a tomato on it. It flaps proudly.' : 'A Lumen Development flag. The logo is a little sun rising over a tower. The sun looks nervous.');
  P(m, ['trailer'], 67, 38, { sign: 'STORAGE', color: '#d8d4e0' });
  chk(m, 67, 38, ['SITE STORAGE. Locked. Through the window: four hundred folding chairs for the groundbreaking ceremony,', 'and one podium that says LUMEN on it in gold. The podium looks lonely. Podiums always do.'], { w: 2 });
  m.npc('gus', 66, 46, { look: worker({ skin: 'b', hair: '#5a5a5a', old: true, beard: 'full', hatColor: '#f4f4f0', shirt: '#4a6ab0' }), dir: 'down', wander: 2,
    talk: talkBy('Gus (Asst. Foreman)', ['Rex has been in that trailer thirty-one hours. I\'m the assistant foreman. I\'ve been assisting by standing out here.', 'It\'s an important job. If I go in, then who\'s out here? Nobody. That\'s who.'],
      'Rex came out and called a paid Wildlife Delay. Then he went back in and slept. I\'m still assisting. The trailer\'s never been safer.',
      'Rex does his community service in the raised beds. I run the small raised beds. Mostly I stand next to them. They\'re growing anyway. That\'s assisting.') });
  m.npc('sparrow_se', 60, 49, { critter: 'sparrow', dir: 'right', wander: 2, talk: function* (g) { yield* say(g, 'A sparrow standing on top of a traffic cone, directing nobody. It is doing a better job than the cone.'); } });

  // ================================================================ check-in yard extras
  P(m, ['planter'], 60, 17); P(m, ['planter'], 66, 17);
  chk(m, 66, 17, 'Corporate planters. The plants are plastic. Someone has been watering them anyway, every day, very gently.');
  m.npc('carl', 67, 20, { look: { skin: 'a', hair: '#c8a86a', hairStyle: 'short', shirt: '#e8e4ee', pants: '#3a3a5a', accent: '#c84a4a', accentStyle: 'tie', backpack: '#6a5a4a' }, dir: 'right',
    talk: talkBy('Arlo (Fountain Sales)', ['I\'m here to sell Lumen a fountain. A decorative one. For the lobby of the tower.', 'Marisol\'s been checking me in for an hour. She\'s very thorough. She asked my shoe size.'],
      'Lumen cancelled the fountain order. Marisol says I can still check in. I check in every day now. It\'s nice to be expected somewhere.',
      'I sold the garden a birdbath. It\'s the same fountain. It\'s a birdbath now. Everything\'s a birdbath if you believe.') });
  m.npc('dot', 61, 26, { look: { skin: 'd', hair: '#e8762a', hairStyle: 'bun', hat: 'cap', hatColor: '#6a4a2a', shirt: '#8a5a2a', pants: '#5a4a3a', backpack: '#c8a070' }, dir: 'up',
    talk: talkBy('Dot (Courier)', ['Package for "MR. V. LUMEN, SITE 1." It\'s a gold shovel.', 'Third gold shovel this week. He keeps sending them back. Too shiny. Not shiny enough. I just carry the shovels.'],
      'Shovel got returned again. "No longer required." First time I\'ve ever seen a shovel look relieved.',
      'Package for "THE GARDEN." It\'s seeds. From the gnomes in Green Shire. The return address says "WITH DENTAL."') });

  // ================================================================ NE: riggers under the crane
  m.npc('ana', 60, 6, { look: worker({ skin: 'c', hair: '#1a1a1a', hairStyle: 'bun', hatColor: '#e84a3a', shirt: '#3a7ae0' }), dir: 'right',
    talk: talkBy('Ana (Rigger)', ['We talk to Lou with hand signals. This one means "lift." This one means "lower." This one means "are you okay up there."', 'We use that last one the most.'],
      'Lou signals back "sandwich." Every time. Whatever we ask. I think he\'s okay. I think.',
      'Lou signals "garden" now. Raj made that one up. It\'s just waving. We wave a lot now.') });
  m.npc('raj', 63, 6, { look: worker({ skin: 'b', hair: '#2a1a14', beard: 'goatee', hatColor: '#e84a3a', shirt: '#e8c868' }), dir: 'left',
    talk: talkBy('Raj (Rigger)', ['Ana made up the "are you okay" signal. It\'s a thumbs up with a little wiggle. I think it\'s beautiful.', 'Lou\'s been up there since Tuesday. Union says he can come down when Scaffolding signs off. Scaffolding is Iggy. Iggy is on lunch. Iggy is always on lunch.'],
      'Wildlife Delay means no lifts. So we just... signal. "How are you." "Fine." "Sandwich." It\'s the best conversation I\'ve had all year.',
      'I invented the "garden" signal. It\'s just waving. Ana says that\'s not a signal. I wave at her. She waves back. It\'s a signal.') });
  P(m, ['crate'], 70, 7, { stack: 2 }); P(m, ['toolbox'], 59, 8, { color: '#f2c230' }); P(m, ['bucket'], 68, 4);

  // ================================================================ ambient birds around the haul road
  m.npc('pigeon_road', 28, 21, { enemyArt: 'pigeon', dir: 'left', wander: 2, talk: function* (g) { yield* say(g, 'Coo. (A pigeon is guarding a single french fry with its entire body.)'); } });
  m.npc('pigeon_road2', 14, 25, { enemyArt: 'pigeon', dir: 'right', wander: 2, talk: function* (g) { yield* say(g, 'Coo. (The pigeon looks at your hard hat with professional interest. It is a Local 212 member. It has a tiny card.)'); } });

  // ================================================================ centre-east: the puddle (or pond) debate
  P(m, ['puddle'], 50, 29, { size: 1.3 });
  m.npc('frog_puddle', 50, 29, { critter: 'frog', dir: 'down',
    talk: function* (g) { yield* say(g, g.flag('ch8.done') ? 'The frog sits in its pond. It has a ring of stones now, and a lily pad that someone clearly bought at a store. The frog does not care where the lily pad came from.' : 'A frog in a puddle. Or a pond. It blinks at you slowly, the way you blink at someone who\'s still deciding.'); } });
  m.npc('fitz', 48, 29, { look: worker({ skin: 'b', hair: '#6a4a2a', hairStyle: 'buzz', hatColor: '#f4f4f0', shirt: '#7a8a5a' }), dir: 'right',
    talk: talkBy('Fitz', ['It\'s a puddle.', 'Cormac says it\'s a pond because there\'s a frog in it. A frog doesn\'t make it a pond. If I sit in a bathtub, it doesn\'t become a lake.'],
      'Wildlife Delay covers ponds. Cormac filed the paperwork. They approved it. I\'m not mad. I\'m a little mad.',
      'They put a little sign on it. "POND." I took a picture with it. Don\'t tell Cormac.') });
  m.npc('cormac', 52, 29, { look: worker({ skin: 'a', hair: '#c84a2a', hairStyle: 'curly', beard: 'full', hatColor: '#f2c230', shirt: '#3a5a8a' }), dir: 'left',
    talk: talkBy('Cormac', ['It\'s a pond. It has a frog. Ponds have frogs. Puddles have regret.', 'The frog has been here four days. You don\'t stay four days in a puddle. You stay four days in a HOME.'],
      ['Wildlife Delay. Official. The frog is wildlife.', 'Fitz brought it a leaf to sit on. He says he dropped it. Nobody drops a leaf that carefully.'],
      'We dug it out a little and lined it with stones. It\'s a real pond now. The frog acted like it always was.') });
  P(m, ['sign'], 47, 31, { face: '#fff2b0' });
  chk(m, 47, 31, 'A hand-lettered sign: "POND?" The question mark has been crossed out and put back four times.');
  P(m, ['pallets', 'pallet'], 54, 28); P(m, ['crate'], 55, 28, { stack: 2 });
  chk(m, 54, 28, 'Pallets of paving stones for the plaza. Somebody has quietly set eight of them aside in a ring. About pond-sized.', { w: 2 });
  P(m, ['bucket'], 47, 28);

  // ================================================================ SE: lunch by the south fence
  P(m, ['pallets', 'pallet'], 59, 51); P(m, ['crate'], 59, 51, { dy: -4, solid: false, stack: 2 });
  chk(m, 59, 51, 'A pallet of crates marked LUMEN — DECORATIVE BOULDERS (FOAM). One has been opened. The boulder inside is very light and very sad.');
  P(m, ['umbrellatable', 'table'], 65, 50, { color: '#3a7ae0' });
  P(m, ['bucket'], 68, 51);
  m.npc('mabel', 63, 50, { look: worker({ skin: 'd', hair: '#d8d0c0', hairStyle: 'bun', old: true, hatColor: '#3a3a4a', shirt: '#8a5a3a', glasses: true }), dir: 'right',
    talk: talkBy('Mabel (Welder)', ['Lunch is thirty minutes. I eat for five, then I look through the fence for twenty-five.', 'Past the fence there\'s the street, and past the street there\'s one tree. I\'ve been watching it get leaves.'],
      'Wildlife Delay, so lunch is all day. That tree has nine new leaves since this morning. I counted. I had time.',
      'They\'re planting trees along this fence. They asked which one I wanted to see from here. I said all of them.') });
  m.npc('toby', 67, 50, { look: worker({ skin: 'c', hair: '#1a1a1a', hairStyle: 'swoop', hatColor: '#f2c230', shirt: '#e8c868' }), dir: 'left',
    talk: talkBy('Toby (Apprentice)', ['Mabel says I eat too fast. I say I eat at the speed of hunger.', 'She\'s teaching me to weld. So far I\'ve welded a fork to a spoon. She says it\'s a start. I made a spork. Nobody asked me to make a spork.'],
      'I welded a little doorway for the frog by the puddle. Mabel says frogs don\'t need doors. The frog uses it, though.',
      ['I welded a trellis for the beans! It\'s crooked. Mabel says beans don\'t mind crooked.', 'I still have the spork. I use it every day.']) });

  // ================================================================ W: boot wash between the container pads
  P(m, ['sign'], 4, 34, { face: '#fff2b0' });
  chk(m, 4, 34, 'BOOT WASH. ALL BOOTS. NO EXCEPTIONS. YES, HOOVES. YES, PAWS.');
  P(m, ['crate'], 3, 35, { stack: 2 });
  P(m, ['hose'], 12, 36); P(m, ['bucket'], 12, 35); P(m, ['puddle'], 11, 37, { size: 0.8 });
  m.npc('yusuf', 11, 36, { look: worker({ skin: 'c', hair: '#2a1a14', beard: 'goatee', hatColor: '#3a7ae0', shirt: '#4a8a8a', apron: '#3a4a5a' }), dir: 'left',
    talk: talkBy('Yusuf (Boot Wash)', ['Boot wash. Step up. Left foot, right foot. ...Paws. Okay. All four. Take your time.', 'Whatever comes in on your boots goes out on your boots. Mud, seeds, little bugs. This site sends a lot of park home on people\'s feet.'],
      'Wildlife Delay, so I wash boots on the way OUT now. Seeds go back where they came from. It feels like returning library books.',
      'Garden crew comes through muddy every day. It\'s good mud now. You can tell. Good mud smells like after it rains.') });
  m.npc('chipmunk_w', 10, 37, { critter: 'chipmunk', dir: 'right', wander: 2,
    talk: function* (g) { yield* say(g, 'A chipmunk is drinking from the boot-wash runoff. It looks up at you like you caught it doing something.'); } });

  // ================================================================ south-centre: the mud pit and the cone man
  P(m, ['cart'], 25, 38);
  chk(m, 25, 38, ['A wheelbarrow, stuck in the mud up to its axle.', 'Someone has hung a tag on the handle: "IT LIVES HERE NOW. DO NOT ATTEMPT."']);
  P(m, ['conestack'], 34, 37); P(m, ['cone'], 32, 39); P(m, ['cone'], 34, 40);
  m.npc('cyrus', 33, 38, { look: worker({ skin: 'b', hair: '#4a3a2a', hairStyle: 'short', beard: 'stache', hatColor: '#ff8a1e', shirt: '#e8762a' }), dir: 'left', wander: 1,
    talk: talkBy('Cyrus (Cones)', ['Cones. Every morning I put them out, every night I bring them in. Forty-two cones.', 'Most people put cones where the danger is. I put them where they look right. The danger can come to the cones.'],
      'Wildlife Delay. I put six cones in a circle around the frog. Nobody asked me to. I just knew where they went.',
      'No more danger on site. I still put the cones out. Now they mark where the sunflowers go. The cones are thrilled. You can tell. They\'re more orange.') });

  // ================================================================ by the haul road: the timekeeper
  P(m, ['umbrellatable', 'table'], 41, 36, { color: '#f2c230' });
  P(m, ['sign'], 39, 35, { face: '#fff2b0' });
  chk(m, 39, 35, 'TIME CLOCK. PUNCH IN. PUNCH OUT. DO NOT PUNCH THE TIME CLOCK. (We know it was you, Bo.)');
  m.npc('greta', 40, 37, { look: worker({ skin: 'a', hair: '#e8c868', hairStyle: 'ponytail', glasses: true, hatColor: '#f4f4f0', shirt: '#6a5a8a' }), dir: 'right',
    talk: talkBy('Greta (Timekeeper)', ['I keep the time sheets. Rex: thirty-one hours. Lou: since Tuesday, technically airborne. Sully: asleep, but on the clock.', 'Dennis has been in orientation for three weeks. Orientation is paid. Dennis is my highest earner.'],
      'Paid Wildlife Delay. Everybody\'s on the clock and nobody\'s working. Payroll is going to think I made it up. I wish I\'d made it up. It\'s beautiful.',
      'Garden hours. I don\'t clock anybody in now. I just write down who looked happy. It\'s a longer list than you\'d think.') });

  // ================================================================ east: the chair guard
  P(m, ['chair'], 62, 35, { color: '#8a8ea0' });
  chk(m, 62, 35, 'One folding chair, borrowed from the four hundred in storage. Benny says it\'s "for a test."');
  m.npc('benny', 63, 35, { look: { skin: 'c', hair: '#2a1a14', hairStyle: 'buzz', hat: 'police', hatColor: '#2a3a6a', shirt: '#3a4a7a', pants: '#2a2a3a', accent: '#e8c040', accentStyle: 'badge' }, dir: 'down',
    talk: talkBy('Benny (Security)', ['I guard the storage trailer. Four hundred folding chairs for the groundbreaking.', 'Nobody has ever tried to steal a chair. I\'d like someone to try. Just one chair. I\'ve been training.'],
      'Groundbreaking\'s off, so now I\'m guarding four hundred chairs from nothing. Same as before, but now it\'s official.',
      'They gave the chairs to the garden. Now I guard people sitting in them. It\'s much harder. They keep offering me a seat.') });

  // ================================================================ west: the site dog
  m.npc('rivets', 15, 29, { critter: 'dog_small', dir: 'left', wander: 2,
    talk: function* (g) { yield* say(g, g.flag('ch8.done') ? 'Rivets, the site dog, is digging in a garden bed. For once, everyone is fine with it. He seems a little disappointed.' : 'Rivets, the site dog. His tiny vest says SECURITY. Today he has secured one sandwich, from Ronnie.'); } });

  // ================================================================ scatter: pebbles and weeds on open soil
  scatter(m, 3, 4, 26, 15, 34, [['rock', { size: 0.45 }], ['rock', { size: 0.6 }], 'tuft', 'pebbles'], 3);
  scatter(m, 36, 4, 20, 17, 26, [['rock', { size: 0.5 }], 'tuft', 'pebbles'], 7);
  scatter(m, 3, 25, 18, 26, 30, [['rock', { size: 0.5 }], 'tuft', 'pebbles', 'leaves'], 11);
  scatter(m, 22, 35, 22, 16, 22, [['rock', { size: 0.5 }], 'tuft', 'pebbles'], 17);
  scatter(m, 34, 24, 22, 12, 24, [['rock', { size: 0.5 }], 'tuft', 'pebbles'], 23);
  scatter(m, 46, 44, 26, 8, 18, [['rock', { size: 0.5 }], 'tuft', 'pebbles'], 29);
  scatter(m, 58, 35, 14, 4, 6, ['tuft', 'pebbles'], 31);
  // weeds along the fences
  for (let x = 4; x < 72; x += 5) { P(m, ['tuft'], x, 4, { solid: false, seed: x }); P(m, ['tuft'], x + 2, 51, { solid: false, seed: x + 1 }); }
}
