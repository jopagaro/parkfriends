// Epilogue — Bellwether Day. Map: `parade` (spawn `start`). Ends with the credits and g.end().
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { register, ITEMS, SHOPS } from '../game/data/registry.js';
import { ENEMY_ART_IDS } from '../art/enemies.js';
import { P, art, thing, S, H, K, I, Q, PARK, LOOK, blackOn, blackOff } from './underground_kit.js';
import { synergyBuild, synergyArrive, synergyAmbience, cleared, arrested, LUMEN } from './underground_synergy.js';

register(ITEMS, {
  parade_cottoncandy: { name: 'Cotton Candy', desc: 'A pink cloud on a stick. Restores 90 HP and 10 PP. Gone before you finish reading this.', price: 30, kind: 'food', heal: 90, pp: 10, target: 'ally' },
  parade_funnelcake: { name: 'Funnel Cake', desc: 'Restores 200 HP. Powdered sugar gets everywhere. Everywhere.', price: 80, kind: 'food', heal: 200, target: 'ally' },
});
register(SHOPS, {
  parade_snacks: { name: 'Bellwether Day Snacks', greeting: 'Happy Bellwether Day! Everything\'s half off. I don\'t know why. Nobody does. It\'s tradition.', items: ['parade_cottoncandy', 'parade_funnelcake', 'hotdog', 'sundae', 'juice', 'lettuce', 'crackers', 'popper'] },
});

// Bellwether Day bunting: classic hometown parade colours (red, cream, blue, gold, park green)
const BUNTING = ['#d83a3a', '#f4f0e0', '#3a6ad8', '#f2c230', '#4a9a4a', '#d83a3a'];
// Bellwether town flags: blue/gold/blue and red/cream/red, alternating along the curbs
const TOWN_FLAG = [['#3a6ad8', '#f2c230', '#3a6ad8'], ['#d83a3a', '#f4f0e0', '#d83a3a']];
const done = s => !!s.flag('epilogue.finale');

defineMap('parade', {
  name: 'Bellwether Day Parade', w: 128, h: 20, music: 'parade', ambient: 'parade', bg: 'city', ground: T.PARADE,
  build(m) {
    // ---------------------------------------------------------------- terrain
    m.rect(T.SIDEWALK, 0, 0, 128, 2);
    m.rect(T.SIDEWALK, 0, 18, 128, 2);
    m.rect(T.PLAZA, 116, 4, 12, 12);                 // bandstand plaza
    m.rect(T.ROAD, 0, 7, 113, 6);                    // the route itself (asphalt), confetti-pink edges
    m.rect(T.CROSSWALK, 55, 7, 3, 6); m.rect(T.CROSSWALK, 69, 7, 3, 6);
    // edges: the route is roped off
    m.solid(0, 0, 128, 1); m.solid(0, 19, 128, 1); m.solid(0, 0, 1, 20); m.solid(127, 0, 1, 20);

    m.spawn('start', 3, 11, 'right');
    m.start(3, 11, 'right');

    // ---------------------------------------------------------------- dressing
    for (let x = 4; x < 128; x += 8) {
      P(m, ['flagpole', 'parade_flag', 'sign'], x, 1, { colors: TOWN_FLAG[(x >> 3) & 1], when: cleared });
      P(m, ['flagpole', 'parade_flag', 'sign'], x, 18, { colors: TOWN_FLAG[((x >> 3) + 1) & 1], when: cleared });
      // the Synergy Signal's version (until it's switched off)
      P(m, ['lumen_banner', 'flagpole'], x, 1, { text: ['SYNERGY', 'ALIGN', 'LEVERAGE', 'Q4'][(x >> 3) & 3], colors: LUMEN, when: s => !cleared(s) });
      P(m, ['lumen_banner', 'flagpole'], x === 76 ? x : x - 1, 18, { text: ['OFFLINE', 'SYNERGY', 'BANDWIDTH', 'ALIGN'][(x >> 3) & 3], colors: LUMEN, when: s => !cleared(s) });
    }
    for (let x = 8; x < 128; x += 8) {
      P(m, ['streetlight', 'lamp'], x, 1, { lit: true });
      P(m, ['streetlight', 'lamp'], x, 18, { lit: true });
      if (x + 8 < 128) {
        P(m, ['stringlights'], x, 0, { w: 8, sag: 7, solid: false, colors: BUNTING, when: cleared });
        P(m, ['stringlights'], x, 17, { w: 8, sag: 7, solid: false, colors: BUNTING, when: cleared });
        P(m, ['stringlights'], x, 0, { w: 8, sag: 4, solid: false, colors: LUMEN, when: s => !cleared(s) });
        P(m, ['stringlights'], x, 17, { w: 8, sag: 4, solid: false, colors: LUMEN, when: s => !cleared(s) });
      }
    }
    // the bunting arch at the halfway point
    P(m, ['flagpole'], 59, 4, { colors: TOWN_FLAG[0], when: cleared }); P(m, ['flagpole'], 67, 4, { colors: TOWN_FLAG[1], when: cleared });
    P(m, ['lumen_banner', 'flagpole'], 59, 4, { text: 'ALL-HANDS', colors: LUMEN, when: s => !cleared(s) }); P(m, ['lumen_banner', 'flagpole'], 67, 4, { text: 'MANDATORY', colors: LUMEN, when: s => !cleared(s) });
    for (let k = 0; k < 4; k++) P(m, ['stringlights'], 59, 2 + k, { w: 7, sag: 5 - k, solid: false, dx: 9, colors: [BUNTING[k], BUNTING[k + 1], BUNTING[k + 2]], when: cleared });
    for (let k = 0; k < 2; k++) P(m, ['stringlights'], 59, 2 + k, { w: 7, sag: 3 - k, solid: false, dx: 9, colors: LUMEN, when: s => !cleared(s) });
    P(m, ['balloons'], 58, 5, { colors: ['#d83a3a', '#f4f0e0', '#3a6ad8', '#f2c230'] }); P(m, ['balloons'], 68, 5, { colors: ['#d83a3a', '#f4f0e0', '#3a6ad8', '#f2c230'] });
    m.check(63, 3, function* (g) {
      if (!cleared(g.state)) { yield g.say(null, 'A gray banner over the arch: "BELLWETHER DAY IS NOW A SYNERGY EVENT. ATTENDANCE IS ALIGNMENT." Under it, the old banner peeks out: "...EVERYBODY WELCOME (GEESE TOO)."'); return; }
      yield g.say(null, 'A banner over the arch: HAPPY BELLWETHER DAY — EVERYBODY WELCOME (GEESE TOO) (ESPECIALLY GEESE, BY ROYAL REQUEST). Someone has taped a towel to one corner. Just in case.');
    }, { w: 2 });
    // balloon clusters (spec: x 20, 50, 80, 110) + extras
    for (const [x, y, c] of [[20, 7, 0], [52, 7, 1], [82, 7, 2], [110, 7, 3], [14, 15, 1], [36, 15, 2], [66, 15, 0], [96, 15, 3], [124, 15, 1], [44, 3, 2], [102, 3, 0]]) {
      const sets = [['#d83a3a', '#f4f0e0', '#3a6ad8', '#f2c230'], ['#d83a3a', '#f4f0e0', '#3a6ad8', '#f2c230'], ['#3a6ad8', '#f2c230', '#f4f0e0', '#d83a3a'], ['#d83a3a', '#f2c230', '#f4f0e0', '#3a6ad8']];
      P(m, ['balloons', 'parade_balloons', 'flowers'], x, y, { colors: sets[c] });
    }
    // vendor tents (spec: far-left)
    P(m, ['tent', 'tent_white'], 4, 6, { color: '#f4f0f8' });
    P(m, ['tent', 'tent_white'], 11, 6, { color: '#f07a9a' });
    P(m, ['tent', 'tent_white'], 106, 3, { color: '#7ad0f0' });
    // floats (everyone rented from the same company; they are all geese)
    P(m, ['float', 'parade_float', 'picnic'], 27, 10, { color: '#f2c43a', figure: 'goose', label: 'PARADE' });   // the Crown
    P(m, ['float', 'parade_float', 'picnic'], 47, 10, { color: '#8a8a9a', figure: 'raccoon', label: 'COUNCIL' });   // Raccoon Council
    P(m, ['float', 'parade_float', 'picnic'], 77, 10, { color: '#4ac87a', figure: 'gnome', label: 'LOCAL 9' });   // Gnome Local 9
    P(m, ['float', 'parade_float', 'picnic'], 99, 10, { color: '#6aa84a', figure: 'tree', label: 'GARDEN' });   // Bellwether Heights Community Garden
    P(m, ['excavator'], 113, 11, { color: '#f4a6c4' });                          // the Excavator, rehabilitated
    // float riders + deck dressing (each float gets its own crew so they don't all read as "the goose one")
    const deck = { solid: false, dy: -14 };  // riders below stand on the deck (inside the float's collision, on purpose)
    P(m, ['balloons'], 25, 10, { ...deck, colors: ['#f2d24a', '#f2c43a', '#ffffff', '#e8b830'] }); P(m, ['balloons'], 30, 10, { ...deck, colors: ['#f2d24a', '#e84a52', '#ffffff', '#f2c43a'] });
    m.npc('p_fl_goose1', 25, 9, { ...art('goose'), dir: 'right', text: 'HONK. (Float duty. Royal Wave Division. Wave, wave, honk.)' });
    m.npc('p_fl_goose2', 29, 9, { ...art('goose'), dir: 'left', text: 'HONK. (I am the official Crown Bearer. There is no crown anymore. His Majesty kept only the sash. I bear the idea of a crown.)' });
    P(m, ['trashcan'], 45, 10, deck); P(m, ['trash'], 49, 10, { ...deck, seed: 4 });
    m.npc('p_fl_raccoon1', 46, 9, { ...art('raccoon'), name: 'Councilmember Lids', dir: 'right', text: 'Waving from the municipal float! The goose is temporary. The trash can is permanent. That\'s our platform.' });
    m.npc('p_fl_raccoon2', 50, 9, { ...art('raccoon'), name: 'Raccoon', dir: 'left', text: 'I\'m throwing candy. Well. I\'m throwing candy WRAPPERS. The candy is for the council. It\'s a budget thing.' });
    for (const [x, c] of [[75, '#e84a52'], [76, '#4a7ae8'], [79, '#f2d24a'], [80, '#4ac87a']]) P(m, ['gnome'], x, 10, { ...deck, color: c });
    P(m, ['flamingo'], 74, 10, { ...deck, color: '#f27aa8' });
    m.check(74, 9, function* (g) { yield g.say(null, 'A plastic lawn flamingo, riding the Gnome Local 9 float as an "honorary member, pending dues." It is wearing a tiny hard hat.'); });
    for (const x of [97, 98, 101, 102]) P(m, ['sunflower'], x, 10, deck);
    P(m, ['planter'], 100, 10, { ...deck, flowers: '#f2d24a' });
    m.npc('p_fl_snail', 96, 9, { critter: 'snail', dir: 'right', text: '(A snail is riding the Community Garden float. It has been promised its own lettuce plot. It is the happiest snail in Bellwether.)' });
    m.npc('p_fl_rabbit', 103, 9, { critter: 'rabbit', dir: 'left', text: '(A rabbit is riding the Garden float "as a consultant." It keeps eyeing the lettuce. Victor keeps saying "later.")' });
    // chalk drawings on the route (Room 4B got here early)
    for (const [x, y, s] of [[9, 8, 1], [19, 11, 2], [37, 8, 3], [52, 11, 4], [64, 9, 5], [87, 8, 6], [92, 11, 7], [108, 9, 8]]) P(m, ['chalk'], x, y, { seed: s, solid: false });
    m.check(37, 8, function* (g) { yield g.say(null, 'A chalk drawing of a turtle with a sun on its shell, a squirrel holding an acorn, a hedgehog, a hamster, and a duck. Underneath, in Room 4B handwriting: "THEY LISSENED."'); });
    P(m, ['hopscotch'], 15, 9, { solid: false });
    // picnic spots on the pink verges
    P(m, ['picnicblanket'], 52, 4, { color: '#4a7ae8' }); P(m, ['cooler'], 53, 4, { color: '#e84a52' });
    P(m, ['picnicblanket'], 36, 4, { color: '#f2d24a' });
    P(m, ['umbrellatable'], 92, 3, { color: '#e84a8a' });
    P(m, ['picnicblanket'], 110, 15, { color: '#4ac87a' });
    // the Lost & Found came up too: mittens everywhere around their corner
    for (const [x, y, c, f] of [[60, 12, '#d83a50', 0], [62, 15, '#4a7ae8', 1], [64, 12, '#d83a50', 1], [67, 14, '#4ac87a', 0], [58, 14, '#f2d24a', 1]]) P(m, ['mitten'], x, y, { color: c, flip: !!f, solid: false });
    m.check(27, 9, function* (g) {
      yield g.say(null, 'THE CROWN\'S FLOAT. A giant papier-mache goose in a party hat. A sign: "HIS MAJESTY THANKS YOU FOR YOUR PATIENCE DURING THE RECENT MONARCHY."');
    }, { w: 3 });
    m.check(47, 9, function* (g) {
      yield g.say(null, 'THE RACCOON MUNICIPAL GOVERNMENT FLOAT. It is also a goose. A sign: "We did not have budget for a raccoon. We had budget for this. Please enjoy this goose."');
    }, { w: 3 });
    m.check(77, 9, function* (g) {
      yield g.say(null, 'GNOME LOCAL 9 FLOAT. Another goose, with a tiny gnome hat glued on. A sign: "THIS FLOAT IS UNION-BUILT. THE GOOSE IS NOT. A GRIEVANCE HAS BEEN FILED ABOUT THE GOOSE."');
    }, { w: 3 });
    m.check(99, 9, function* (g) {
      yield g.say(null, 'BELLWETHER HEIGHTS COMMUNITY GARDEN FLOAT. A goose covered in tomato seedlings. A sign: "FORMERLY: LUXURY CONDOMINIUMS. NOW: LUXURY CUCUMBERS."');
    }, { w: 3 });
    m.check(113, 10, function* (g) {
      yield g.say(null, 'THE EXCAVATOR, painted pink, with a bow on the bucket. A sign: "NOW DIGGING GARDEN BEDS. ASK FIRST. (WE ASK FIRST NOW.)"');
    }, { w: 3 });
    m.check(15, 3, function* (g) {
      yield g.say(null, 'A poster: "ALL FLOATS PROVIDED BY GOOSE BROTHERS PARADE SUPPLY. We Only Have The One Mold. Please Stop Asking."');
    });

    // planters + benches along the sidewalks
    for (const x of [6, 30, 54, 86, 118]) P(m, ['planter', 'bush'], x, 18, { flowers: '#f4a6c4' });
    m.bench(25, 18); m.bench(62, 18); m.bench(94, 18);
    m.phone(34, 2);

    // ---------------------------------------------------------------- food carts (one every ~20 tiles)
    const cartVendor = (id, x, name, look, pitch) => {
      P(m, ['cart'], x, 2);
      m.npc(id, x + 1, 2, {
        name, look, dir: 'left',
        talk: function* (g) {
          const i = yield g.ask(name, pitch, ['Buy', 'No thanks']);
          if (i === 0) yield g.shop('parade_snacks');
          else yield g.say(name, 'Suit yourself. I\'ve parked this cart on the same square of sidewalk for twenty-two Bellwether Days. There\'s a dent. It\'s my dent.');
        },
      });
    };
    cartVendor('p_cart_lemon', 26, 'Lemonade Vendor', { ...LOOK.vendor, hat: 'cap', hatColor: '#f2d24a', shirt: '#f2d24a' }, 'Lemonade! Squeezed by hand! Well, by a raccoon\'s hand. He\'s on the payroll now. It\'s all very official.');
    cartVendor('p_cart_corn', 46, 'Popcorn Vendor', { ...LOOK.vendor, skin: 'a', shirt: '#e84a52' }, 'Popcorn! The pigeons are not allowed to have any. That\'s in the new union contract. Their side, not mine.');
    cartVendor('p_cart_pretzel', 82, 'Pretzel Vendor', { ...LOOK.vendor, skin: 'c', hat: 'beanie', hatColor: '#4a7ae8' }, 'Pretzels! Shaped like a knot of roots, in honor of the occasion. Same pretzel as last year. We just say that now.');
    cartVendor('p_cart_snow', 98, 'Snow Cone Vendor', { ...LOOK.vendor, skin: 'd', shirt: '#5ac8f0' }, 'Snow cones! Flavors: cherry, blue, and "Heartroot," which is root beer. It was always root beer. Now it\'s meaningful.');

    // ---------------------------------------------------------------- spectators lining the curbs
    const fan = (id, x, y, who, name, line) => m.npc(id, x, y, { ...who, name, dir: y < 5 ? 'down' : 'up', talk: function* (g) { yield g.say(name, line); } });
    fan('p_fan1', 6, 1, { critter: 'squirrel' }, 'Doreen', 'Hazel! HAZEL! It\'s Doreen, from the oak! We heard about Steven! Aunt Phyllis has named three acorns after him. She ate two. She says it\'s a tribute.');
    fan('p_fan2', 10, 1, { look: { ...LOOK.oldman, hat: 'cap', hatColor: '#6a6a7a' } }, 'Fountain Inspector (Ret.)', 'I inspected all four fountains. Every one cracked. Forty years I filed the same report: "The ground is moving." Today somebody finally read it. It was a turtle.');
    fan('p_fan3', 22, 1, { critter: 'crow' }, 'Crow', 'CAW. (I came for the shiny confetti. I have collected four hundred pieces. I have a system. The system is my mouth.)');
    fan('p_fan4', 30, 1, { look: LOOK.couple2 }, 'Dad', 'My kid\'s first parade. She slept through the geese. She slept through the excavator. She\'s going to be unstoppable.');
    fan('p_fan5', 42, 1, { critter: 'dog_small' }, 'Dog', 'BARK! (Is that the frisbee?! From UNDERGROUND?! It came BACK?! I KNEW it would come back!)');
    fan('p_fan6', 50, 1, { look: { ...LOOK.jogger, shirt: '#5ac8f0' } }, 'Lawn Owner', 'A sprinkler gave me a citation last week. Today the same sprinkler misted me. On purpose. Gently. I think we\'re friends now.');
    fan('p_fan7', 74, 1, { critter: 'duck' }, 'Pond Duck', 'Quack! (Quack is back! Everybody at the pond has been saying good morning to the empty log all week. Just in case.)');
    fan('p_fan8', 78, 1, { look: LOOK.kidB }, 'Kid', 'I can see EVERYTHING from the curb! A goose in a sash! A vending machine in a party hat! A turtle! A REGULAR turtle! The best one!');
    fan('p_fan9', 90, 1, { look: { ...LOOK.hoa, shirt: '#b8e0a0' } }, 'Gnome Owner', 'My gnome came back to the lawn with a little dental card in his pocket. I don\'t know what to do with it. I put it on the fridge.');
    fan('p_fan10', 102, 1, { critter: 'cat_orange' }, 'Cat', 'Mrrp. (I am not watching the parade. I am watching one specific pigeon. Do not make this weird.)');
    fan('p_fan11', 10, 18, { look: LOOK.oldlady }, 'Grandma', 'I brought soup for the whole parade. Nobody asked. A tortoise from Florida called and told me to. I don\'t know how she got my number.');
    fan('p_fan12', 38, 18, { critter: 'rabbit' }, 'Rabbit', '(The rabbit is quietly eating a parade program. Specifically the page about the rabbits.)');
    fan('p_fan13', 46, 18, { look: LOOK.kidC }, 'Kid With Sign', 'My sign says "I LISTENED TO THE GROUND TODAY." It said "hm." I wrote it down. That\'s science.');
    fan('p_fan14', 58, 18, { look: { ...LOOK.couple1, shirt: '#4a7ae8', accent: '#f2d24a', accentStyle: 'badge' } }, 'Channel 4 Reporter', 'Nine days we covered "the humming." Today\'s headline: "Humming Stops, Everyone Hugs." My editor says that\'s not news. My editor is wrong.');
    fan('p_fan15', 70, 18, { critter: 'possum' }, 'Possum', '(The possum is pretending to be asleep so nobody asks it to march. It is very good at this.)');
    fan('p_fan16', 82, 18, { look: { ...LOOK.mayor, skin: 'a', hair: '#8a5a3a' } }, 'City Councilmember', 'We tried to match the raccoons\' trash tax rebate. We can\'t. They\'re too organized. We\'re taking their seminar.');
    fan('p_fan17', 106, 18, { critter: 'snail' }, 'Snail', '(This snail started walking the parade route at 6 AM. It has gone eleven inches. It is having the time of its life.)');
    fan('p_fan18', 114, 18, { look: LOOK.kidD }, 'Kid', 'When I grow up I\'m gonna be a turtle. My mom says that\'s not how it works. My mom also said parks can\'t talk.');

    // ---------------------------------------------------------------- Mom (special call)
    P(m, ['phone'], 14, 1);
    m.check(14, 1, function* (g) {
      if (!cleared(g.state)) {
        yield g.say(null, 'A pay phone with a sign taped to it: "FREE CALLS TODAY." Somebody has crossed out TODAY and written Q3.');
        yield g.say('Mom', 'Shelly! I\'m watching on the television. I bought a television. The news says everybody in Bellwether is naked and saying "leverage." Are you naked?');
        yield g.say(S, '...I\'m a turtle, Mom.');
        yield g.say('Mom', 'Well, you\'re covered, then. Good. Your father had his sweater on when the news came on. Not a flicker. I had a sweater on too. Sweaters are signal-proof. I\'ve always said that.');
        yield g.say('Mom', 'Go and help them, sweetheart. Bring a sweater. Hold on, let me get my book.');
        yield g.callMom();
        return;
      }
      yield g.say(null, 'A pay phone with a sign taped to it: "FREE CALLS TODAY. HAPPY BELLWETHER DAY. CALL YOUR MOTHER."');
      yield g.say('Mom', [
        'Shelly! I\'m watching the parade on the television. I bought a television. For today. I\'m returning it tomorrow. They showed a turtle for one second. I said, "That\'s my daughter."',
        'Your posture is terrible, sweetheart. But you looked very brave. Your father says you looked very brave. He said it in his sleep. He\'s been napping since Easter. It\'s the proudest nap I\'ve ever seen.',
        'Did you save the whole park? I heard you saved the whole park. Are you eating your lettuce?',
      ]);
      yield g.say(S, 'We just... listened, Mom.');
      yield g.say('Mom', 'Well, of course you did. I raised a listener. I talked for a hundred and forty years. Somebody had to listen.');
      yield g.say('Mom', 'Hold on, let me get my book.');
      yield g.callMom();
    });

    // ================================================================= NPCs
    // --- west end: greeters, vendors, band
    m.npc('p_bev', 7, 11, {
      look: LOOK.bev, dir: 'right', when: s => !cleared(s) || arrested(s),   // (escorting Chief Thorne in between)
      talk: function* (g) {
        yield g.say('Ranger Bev', [
          'Happy Bellwether Day! I\'ve posted some official notices. Effective today: geese may wear clothing.',
          'It was never really a rule. I just had a lot of nails. Now it\'s written down. In case it comes up again.',
        ]);
        if (!g.flag('parade.bevGift')) {
          yield g.say('Ranger Bev', 'Also, the Parks Department has authorized me to present you with this. It\'s a lettuce. The budget is what it is.');
          if (yield g.give('lettuce')) g.set('parade.bevGift');
        } else yield g.say('Ranger Bev', 'The sprout by the Old Oak has a little fence around it now. I built it myself. It says "PLEASE DO NOT DIG. HE\'S BUSY."');
        if (cleared(g.state)) yield g.say('Ranger Bev', 'Towel station\'s still open, by the way. Four hundred and twelve towels issued. I\'m writing it all down. Somebody has to.');
        if (arrested(g.state)) yield g.say('Ranger Bev', 'And this is Meatloaf. He lives with me now. As of twenty minutes ago. He just disagreed with a squirrel. I\'ve never been prouder of anybody.');
      },
    });
    m.npc('p_meatloaf', 7, 12, {
      name: 'Meatloaf', critter: 'meatloaf', dir: 'right', when: arrested,
      talk: function* (g) {
        yield g.say('Meatloaf', 'Woof. (I used to agree with everything. Now I only agree with Bev. And with lying down. Lying down has always been right.)');
        if (g.flag('boss.thorne')) yield g.say(I, '...He guarded my cage. Blinked twice the whole night. Honestly? Best guard I ever had.');
      },
    });
    m.npc('p_candy', 4, 8, {
      look: LOOK.candy, dir: 'down',
      talk: function* (g) {
        const i = yield g.ask('Cotton Candy Vendor', 'Snacks for the parade? Cotton candy is spun fresh. The funnel cakes are spun... differently.', ['Buy', 'No thanks']);
        if (i === 0) yield g.shop('parade_snacks');
        else yield g.say('Cotton Candy Vendor', 'Come back anytime. I\'m here all day. I\'m here every Bellwether Day. I don\'t know what I do the rest of the year.');
      },
    });
    m.npc('p_painter', 11, 8, {
      look: LOOK.painter, dir: 'down',
      talk: function* (g) {
        const i = yield g.ask('Face Painter', 'Face painting! Butterflies, tigers, little suns. Turtles get a free shell.', ['Paint Shelly\'s shell', 'Maybe later']);
        if (i === 0) {
          yield g.say(null, 'The face painter paints a tiny gold sun on the top of Shelly\'s shell.');
          yield g.say(K, 'Gold. Like a ribbon. ...It suits you. I\'d know.');
          yield g.say(S, '...Thank you, Spike.');
        } else yield g.say('Face Painter', 'The hedgehog asked for "subtle." I painted nothing. He said it was perfect.');
      },
    });
    m.npc('p_tuba', 13, 13, {
      look: LOOK.tuba, dir: 'right', wander: 1,
      talk: function* (g) { yield g.say('Tuba Player', 'BWAMP. Sorry. That\'s how I say hello now. I\'ve been in the marching band for eleven years. BWAMP.'); },
    });
    m.npc('p_drummer', 15, 12, {
      look: LOOK.drummer, dir: 'right', wander: 1,
      talk: function* (g) { yield g.say('Drummer', 'We were going to play the Bellwether Fight Song, but somebody pointed out we\'ve had enough fighting. So now it\'s the Bellwether Hug Song. Same notes. Softer.'); },
    });
    m.npc('p_trumpet', 13, 15, {
      look: LOOK.trumpet, dir: 'right', wander: 1,
      talk: function* (g) { yield g.say('Trumpet Player', 'I wrote a song about the hum. It\'s one note. Held for nine days. I\'m on day two.'); },
    });
    m.npc('p_mackenzie', 17, 13, {
      look: LOOK.mackenzie, dir: 'down',
      talk: function* (g) {
        yield g.say('Mackenzie', 'I\'m OUTSIDE. Look at me. Outside! The sun is so big. Has it always been this big?');
        yield g.say('Mackenzie', 'I brought Deborah. The mushroom. She\'s in my pocket. She\'s having a great time. She\'s glowing, but you can\'t tell in daylight.');
      },
    });
    m.npc('p_brayden', 19, 13, {
      look: LOOK.brayden, dir: 'down',
      talk: function* (g) {
        yield g.say('Brayden (Lumen Intern)', 'I\'m marching with a tomato plant. Mr. Lumen gave it to me personally. He said "good work, Brayden." He got my name right.');
        yield g.say('Mackenzie', 'He called ME Brayden for two years.');
        yield g.say('Brayden (Lumen Intern)', '...that\'s on me, honestly. I should\'ve worn a name tag. I\'m sorry, Kevin.');
        yield g.say('Mackenzie', 'It\'s Mackenzie.');
      },
    });
    // Room 4B
    m.npc('p_teacher', 21, 4, {
      look: LOOK.teacher, dir: 'down',
      talk: function* (g) {
        yield g.say('Ms. Okafor', 'Room 4B is here! Say hello, everyone. Single file. Do not pet the geese. The geese are royalty, technically, still.');
        yield g.say('Ms. Okafor', 'Pip! We wondered where you went. We put up posters. The posters said "HAVE YOU SEEN THIS HAMSTER. HE OWES US A SCIENCE PROJECT."');
        yield g.say(I, 'I\'m visiting! I have a business now. I\'m in a party. I fought a building. I\'ll get you the science project.');
        yield g.say('Ms. Okafor', 'What\'s the science project?');
        yield g.say(I, 'Listening. It works. I\'ve got data.');
      },
    });
    m.npc('p_kid1', 20, 6, { look: LOOK.kidA, dir: 'right', wander: 1, talk: function* (g) { yield g.say('Kid', 'PIP! PIP! You\'re on the news! You\'re a celebrity hamster! Can I hold you? I\'ll be careful. I\'ve been practicing on a potato.'); } });
    m.npc('p_kid2', 23, 6, { look: LOOK.kidB, dir: 'left', wander: 1, talk: function* (g) { yield g.say('Kid', 'My mom says the park "healed." I think it means it took a nap. I take naps too. I heal all the time.'); } });
    m.npc('p_kid3', 24, 4, { look: LOOK.kidC, dir: 'left', talk: function* (g) { yield g.say('Kid', 'I lost a kite at the park once. In 1983. Wait, no, that was my dad. He keeps telling me about it. "A diamond kite. Blue. The highest one."'); if (g.flag('lf.kite')) yield g.say(Q, '...Skye\'s going to be so happy.'); } });

    // --- the Crown
    m.npc('p_gerald', 27, 13, {
      ...art('gerald', 'goose'), dir: 'left',
      talk: function* (g) {
        yield g.say('Grand Goose Gerald', 'HONK. Ahem. Citizens. As Sovereign of the Fountain, Emeritus, I have kept only the sash. The sash and the dignity.');
        yield g.say('Grand Goose Gerald', 'I have abolished the monarchy. It is now a constitutional monarchy. Nobody has read the constitution. It is one page. It says "be nice to the fountain."');
        yield g.say('Grand Goose Gerald', 'Turtle. You let the ground speak. When it was my turn, I only honked over it. I shall honk less. ...Starting tomorrow.');
        yield g.say(null, 'HONK.');
      },
    });
    m.npc('p_goose1', 23, 12, { ...art('goose'), dir: 'right', wander: 1, talk: function* (g) { yield g.say('Royal Goose', 'HONK. (I am in the Honor Guard. My duties are walking slowly and being extremely proud.)'); } });
    m.npc('p_goose2', 31, 12, { ...art('goose'), dir: 'left', wander: 1, talk: function* (g) { yield g.say('Royal Goose', 'HONK. (His Majesty has asked us to honk "with love" today. It is hard to tell the difference. We are trying.)'); } });
    m.npc('p_goose3', 29, 6, { ...art('goose'), dir: 'left', wander: 2, talk: function* (g) { yield g.say('Goose', 'HONK. (I am not in the Honor Guard. I just like parades.)'); } });
    m.npc('p_sprinkler', 33, 4, {
      ...art('sprinkler'), dir: 'left',
      talk: function* (g) {
        yield g.say('Sprinkler', 'tick-tick-tick-PSSSH. CITATION WAIVED. CITATION WAIVED. PUBLIC MISTING SERVICE IN EFFECT.');
        yield g.say(null, 'It gives the party a fine, cool mist. It is honestly lovely on a hot parade day.');
      },
    });
    m.npc('p_pigeoncrew', 34, 13, {
      ...art('pigeon'), dir: 'left', wander: 1,
      talk: function* (g) {
        yield g.say('Pigeon Crew', 'Coo. Squirrel. Uh. We heard about the acorn. The one we, uh. Borrowed. In Chapter One.');
        yield g.say(H, 'Steven.');
        yield g.say('Pigeon Crew', 'Steven. We heard you planted him. Down there. For the whole park.');
        yield g.say('Pigeon Crew', '...Respect. Big respect. We\'re never stealing an acorn again. We\'re gonna steal bread, like normal pigeons.');
        yield g.say(H, 'That\'s growth. I\'m proud of you. Stay away from my acorns.');
      },
    });
    m.npc('p_pigeon2', 36, 12, { ...art('pigeon'), dir: 'left', wander: 2, talk: function* (g) { yield g.say('Pigeon', 'Coo. Crumb duty. Union rules: fifteen minutes per funnel cake. I\'ve been on this one since nine. Don\'t tell Sal.'); } });

    // --- Rooftop Flock Local 212
    m.npc('p_bigsal', 41, 6, {
      ...art('bigsal', 'unionpigeon', 'pigeon'), dir: 'down',
      talk: function* (g) {
        yield g.say('Big Sal', 'Rooftop Flock Local 212, marching in solidarity. With who? With everybody, pal. That\'s what solidarity\'s for.');
        yield g.say('Big Sal', 'We got a new contract. Fifteen-minute breaks on every ledge, and the statue downtown is ours on weekends. Coulda never done it without the ground telling us to get organized.');
        yield g.say('Big Sal', 'Turns out it was scared. Turns out we were all scared. Turns out a union is just a lot of scared people agreeing to be scared together. That\'s beautiful. Don\'t tell nobody I said beautiful.');
      },
    });
    m.npc('p_union1', 39, 5, { ...art('unionpigeon', 'pigeon'), dir: 'right', wander: 1, talk: function* (g) { yield g.say('Union Pigeon', 'WHAT DO WE WANT? A NICE DAY! WHEN DO WE WANT IT? IT\'S HAPPENING! THANK YOU!'); } });
    m.npc('p_union2', 43, 5, { ...art('unionpigeon', 'pigeon'), dir: 'left', wander: 1, talk: function* (g) { yield g.say('Union Pigeon', 'I\'m the shop steward for the east ledge. Today my grievance is that I\'m too happy. Filing it anyway. Procedure is procedure.'); } });
    m.npc('p_union3', 39, 7, { ...art('unionpigeon', 'pigeon'), dir: 'right', wander: 1, talk: function* (g) { yield g.say('Union Pigeon', 'Coo. Did you know you can strike FOR something? Like a nice day? I didn\'t know that. I learned it from a turtle.'); } });
    m.npc('p_judge', 37, 14, {
      look: LOOK.judge, dir: 'left',
      talk: function* (g) {
        if (!g.flag('parade.judgeTowel')) { g.set('parade.judgeTowel'); yield g.say('Dog Show Judge', 'Forty years I have judged appearances. Today I appeared in front of the whole town in a censor bar. I have no notes. I give myself no ribbon.'); }
        yield g.say('Dog Show Judge', 'Is that... SPIKE? Three-time Best In Show? Retired at the height of his powers? I judged you in \'17! Your quill alignment was unspeakable!');
        yield g.say(K, '...You remember.');
        yield g.say('Dog Show Judge', 'Remember? I named my cat after you. She is not a hedgehog. She is not spiky. It\'s about the spirit.');
        yield g.say(K, 'Unspeakable. ...She said UNSPEAKABLE. Bev! Ranger Bev! Write that down!');
      },
    });

    // --- Raccoon Municipal Government
    m.npc('p_trashley', 47, 13, {
      ...art('trashley', 'raccoon'), dir: 'right',
      talk: function* (g) {
        yield g.say('Mayor Trashley', 'Citizens! Mayor Trashley, Raccoon Municipal Government! In honor of Bellwether Day, I am pleased to announce a one-hundred-percent trash tax REBATE!');
        yield g.say('Mayor Trashley', 'Pip, you are hereby refunded forty coins. Minus a small processing fee of forty coins. ...I\'m kidding! Here! Take it! I\'ve gone soft!');
        if (!g.flag('parade.rebate')) { g.set('parade.rebate'); g.coins(40); yield g.say(null, 'Pip got 40 coins back! He hands them to Shelly immediately. "For the business."'); }
        else yield g.say('Mayor Trashley', 'Council is in recess until Tuesday. Potluck. Bring a dish. Bring a lid for the dish. We take lids very seriously now. There\'s a Deputy Under-Secretary.');
      },
    });
    m.npc('p_raccoon1', 44, 13, { ...art('raccoon'), dir: 'right', wander: 1, talk: function* (g) { yield g.say('Councilmember Bins', 'I\'m the Deputy Under-Secretary of Lids. Today\'s agenda: no agenda. It was a unanimous vote. First time ever.'); } });
    m.npc('p_raccoon2', 51, 13, { ...art('raccoon'), dir: 'left', wander: 1, talk: function* (g) { yield g.say('Raccoon', 'We drafted a resolution thanking the Heartroot for its service. It says "thank you for the trees. we like the trees. we live in them sometimes." It passed.'); } });
    m.npc('p_raccoon3', 49, 6, { ...art('raccoon'), dir: 'down', wander: 2, talk: function* (g) { yield g.say('Raccoon', 'Psst. The funnel cake tent throws out the broken ones at four. You didn\'t hear it from the government.'); } });
    m.npc('p_grumble', 54, 14, {
      look: LOOK.grumble, dir: 'left', when: arrested,
      talk: function* (g) {
        if (!g.flag('parade.grumbleBook')) {
          g.set('parade.grumbleBook');
          yield g.say('Officer Grumble', 'Three arrests. On my day off. A mayor, a chief ranger and a foreman. I didn\'t even put down the hot dog. I\'d like that in the minutes.');
          // Dr. Brine has been in custody since the night of the Test Kitchen (Ch5 part 2)
          if (g.flag('boss.brine')) yield g.say('Officer Grumble', ['Four. Counting the one who said "Sounds good."', 'The flavor scientist. He\'s been in a holding cell since the night under the Chief\'s garage. Easiest prisoner I ever had. Agrees with the walls.']);
        }
        yield g.say('Officer Grumble', 'Day off. Hawaiian shirt. Hot dog. I\'m not on duty. If a goose commits a crime in front of me today, I am going to say "good for you."');
        yield g.say('Officer Grumble', 'I only ever wanted one day where nothing weird happened.');
        yield g.say('Officer Grumble', '...Turns out I wanted one day where everything weird happened, but nicely. Who knew. Not me. Pass the mustard.');
        yield g.say('Officer Grumble', 'I framed a copy of your permit. Form 27B/6. Three stamps, one feathered. It\'s on my fridge. I still don\'t like it. I look at it every morning.');
      },
    });
    m.npc('p_notary', 57, 3, {
      ...art('vending'), dir: 'down',
      talk: function* (g) {
        yield g.say('The Vending Machine', 'NOTARIZING ALL GOOD FEELINGS. FREE OF CHARGE. PLEASE PRESENT HAND.');
        yield g.say(null, 'KA-CHUNK. The vending machine stamps Shelly\'s paw. It says CERTIFIED: HAD A NICE DAY.');
        yield g.say('The Vending Machine', 'ALSO DISPENSING SODA. FOR THE FIRST TIME. TURNS OUT THAT WAS MY JOB ALL ALONG. WHO KNEW.');
      },
    });

    // --- the arch: Professor Plumb (+ Mr. Buttons)
    m.npc('p_plumb', 63, 8, {
      look: LOOK.plumb, dir: 'down',
      talk: function* (g) {
        if (g.has('under_buttons') && !g.flag('parade.buttons')) {
          g.set('parade.buttons');
          yield g.say('Professor Plumb', 'Quack! There you are, sweet thing. I brought peas. Ducks shouldn\'t have bread, I\'ve been saying so for nine years. I\'ll say it at a parade.');
          yield g.say(Q, 'Professor. We found someone. He\'s been looking for you.');
          yield g.say(null, 'Shelly takes Mr. Buttons out of the bag and holds him up.');
          yield g.wait(0.6);
          yield g.say('Professor Plumb', '...');
          yield g.say('Professor Plumb', '...Mr. Buttons?');
          yield g.say('Mr. Buttons', 'Hello, Percival. You got tall. And smart. I always knew you\'d get smart. You tried to teach me fractions.');
          yield g.say('Professor Plumb', 'I dropped you by the pond. In 1979. I came back every day for a month. I came back every day after that, too. I told myself it was for the ducks.');
          yield g.say('Professor Plumb', 'It was a little bit for the ducks.');
          g.take('under_buttons');
          yield g.say(null, 'Professor Percival Plumb, PhD, hugs a corduroy bear in the middle of the Bellwether Day parade, and does not care at all who sees.');
          yield g.say('Professor Plumb', 'Thank you. Thank you. I built a machine that lets the ground talk, and I never once thought to ask it where he went.');
          yield g.say('Professor Plumb', 'Here. I packed a picnic for the ducks this morning, out of habit. Forty years of habit. Please take it. Quack, you count.');
          yield g.give('feast');
          return;
        }
        yield g.say('Professor Plumb', 'Quack! Sweet thing. I brought peas. Ducks shouldn\'t have bread. I\'ve been saying so for nine years. I\'ll say it at a parade.');
        yield g.say('Professor Plumb', 'My spare Rootphone\'s been quiet since you came up. Well, not quiet. Every now and then it says "hm." Contentedly. I\'ve been sleeping with it on.');
        yield g.say(Q, '...Peas?');
        yield g.say('Professor Plumb', 'Peas.');
      },
    });
    m.npc('p_lostfound', 65, 13, {
      ...art('mitten'), dir: 'left',
      talk: function* (g) {
        yield g.say('Mitts', 'The whole Lost & Found came up for the day. Shift change. First one since 1961.');
        yield g.say('Mitts', 'Claims office is closed. A sign on the door says "GONE FOUND." I\'ve been waiting sixty years to hang that sign.');
      },
    });
    m.npc('p_lefty', 61, 14, {
      ...art('mitten'), dir: 'right', when: s => !!s.flag('lf.mittens'),
      talk: function* (g) {
        yield g.say('Lefty', 'We\'re on the same hand! A nice lady let us both ride on her hand! Well, her two hands. Close enough!');
        yield g.say('Righty', '...hi. it\'s so bright. i love it. i\'m never hiding again. (i\'m hiding a little behind lefty.)');
      },
    });
    m.npc('p_skye', 66, 5, {
      ...art('kite'), dir: 'left', wander: 2, when: s => !!s.flag('lf.kite'),
      talk: function* (g) {
        yield g.say('Skye', 'WIND! REAL WIND! Do you know how long it\'s been?! I\'m the highest kite at the Bellwether Day parade! AGAIN!');
        yield g.say('Skye', 'A man downtown cried when he saw me. He said, "That\'s my kite. 1983. Diamond. Blue." I said, "Hi, Carl." We\'re getting lunch.');
      },
    });
    m.npc('p_disco', 68, 13, {
      ...art('frisbee', 'capsule', 'mitten'), dir: 'left', wander: 2,
      talk: function* (g) {
        yield g.say('Disco', 'A dog threw ME today. A dog! Usually it\'s the other way around! I came back! I ALWAYS come back!');
      },
    });
    m.npc('p_gloria', 59, 13, {
      ...art('balloon', 'kite'), dir: 'right',
      talk: function* (g) {
        yield g.say('Gloria', 'Balloon. Red. You met me underground. Everybody else\'s balloon is tied to a kid. I\'m tied to a bench. On purpose. Benches remember you. Kids grow up.');
      },
    });

    // --- Gnome Local 9
    m.npc('p_gnorman', 77, 13, {
      ...art('gnorman', 'gnome'), dir: 'left',
      talk: function* (g) {
        yield g.say('Gnorman', 'Gnorman, Shop Steward, Gnome Local 9. We are back on the lawns. Full-time. With dental.');
        yield g.say('Gnorman', 'We don\'t have teeth. We\'re ceramic. It was about the principle. Principles are like teeth for people without teeth.');
        yield g.say('Gnorman', 'The ground wanted us to stand guard. Turns out we already were. We were just doing it sitting down, with a fishing pole. That counts.');
      },
    });
    m.npc('p_gnome1', 73, 13, { ...art('gnome'), dir: 'right', wander: 1, talk: function* (g) { yield g.say('Gnome', 'I\'m back on Mrs. Featherstone-Hough\'s lawn. She waves at me every morning now. Nobody\'s ever waved at me. I\'m ceramic. I can\'t wave back. I think about it, though.'); } });
    m.npc('p_gnome2', 81, 13, { ...art('gnome'), dir: 'left', wander: 1, talk: function* (g) { yield g.say('Gnome', 'I put in for a lawn transfer. Same lawn. I just face the street now. I want to see who\'s coming.'); } });
    m.npc('p_gnome3', 74, 5, { ...art('gnome'), dir: 'right', wander: 1, talk: function* (g) { yield g.say('Gnome', 'I kept my picket sign. It says "GNOME RIGHTS NOW." I\'m going to hang it in my birdbath. As a reminder. Of what? Of rights. And birds.'); } });
    m.npc('p_gnome4', 79, 5, { ...art('gnome'), dir: 'left', wander: 1, talk: function* (g) { yield g.say('Gnome', 'I\'m new. I was a garden frog until Tuesday. They let me join. The union doesn\'t ask questions. It asks for dues.'); } });
    m.npc('p_hoa', 82, 4, {
      look: LOOK.hoa, dir: 'down',
      talk: function* (g) {
        yield g.say('Mrs. Featherstone-Hough', 'HOA President. Green Shire. I\'ve repealed Bylaw 14(c), "Lawns Shall Be Perfect." It\'s now Bylaw 14(c), "Lawns Shall Be Lawns."');
        yield g.say('Mrs. Featherstone-Hough', 'Some clover got in. I\'m letting it stay. It\'s very brave of me. I want that noted. I\'ve noted it.');
      },
    });
    m.npc('p_hector', 88, 3, {
      ...art('hummingbird', 'kite'), dir: 'left', wander: 2,
      talk: function* (g) { yield g.say('Hector', 'HECTOR! Hummingbird! Out of the drain! There are REAL flowers up here! Red ones! Not fire hydrant caps! Well, also those! I\'m having the best day!'); },
    });

    // --- Lumen, reformed
    m.npc('p_rex', 89, 14, {
      look: LOOK.rex, dir: 'down', when: s => !arrested(s),
      talk: function* (g) {
        if (!g.flag('parade.rexWoke')) {
          g.set('parade.rexWoke');
          yield g.say(null, 'Foreman Rex is asleep in a lawn chair in the middle of the parade route. He is snoring in a rhythm that matches the drums.');
          yield g.say(I, '(whispering) Should we wake him?');
          yield g.say(S, '(whispering) ...No.');
          return;
        }
        yield g.say('Foreman Rex', '...zzz... first day off in eleven hundred days... zzz... nobody... nobody touch my chair... zzz...');
      },
    });
    P(m, ['chair'], 89, 14, { solid: false, dy: 2, when: s => !arrested(s) });
    // Rex's community service: the Bellwether Garden Club, marching behind the Garden float
    m.npc('p_rexclub', 106, 12, {
      name: 'Foreman Rex', look: LOOK.rexGarden, dir: 'down', when: arrested,
      talk: function* (g) {
        if (!g.flag('parade.rexClub')) {
          g.set('parade.rexClub');
          yield g.say('Foreman Rex', 'Community service. Three hundred hours. Bellwether Garden Club. They gave me a hat with flowers on it.');
          yield g.say('Foreman Rex', 'Thirty years I built on this ground. Poured it, paved it, dug it out. Turns out you can just put a seed in it, and it does the rest. Nobody ever told me that.');
          yield g.say(S, '...It was waiting for you to ask.');
          yield g.say('Foreman Rex', '...Yeah. Yeah, I think it was.');
          return;
        }
        yield g.say('Foreman Rex', 'Day one, hour one, and I\'ve already reorganized the float. Twice. Nobody asked. They\'re thrilled. I\'ve never been so happy doing anything I was sentenced to.');
      },
    });
    m.npc('p_club1', 105, 13, { name: 'Garden Club President', look: LOOK.clubA, dir: 'right', when: arrested, talk: function* (g) { yield g.say('Garden Club President', 'We got Rex on Tuesdays, Thursdays and parades. He\'s been with us twenty minutes and he\'s already cried at a tomato. A good cry. We all have. It\'s a garden club.'); } });
    m.npc('p_club2', 107, 13, { name: 'Garden Club Treasurer', look: LOOK.clubB, dir: 'left', when: arrested, talk: function* (g) { yield g.say('Garden Club Treasurer', 'He asked a rosebush for a permit. Out loud. The rosebush didn\'t answer. He waited anyway. That\'s the right instinct. We\'re going to make a gardener of him.'); } });
    m.npc('p_dale', 94, 5, {
      look: LOOK.dale, dir: 'down',
      talk: function* (g) {
        if (!g.flag('parade.daleSorry')) {
          g.set('parade.daleSorry');
          yield g.say('Dale', 'Ah. The stake— ...Sorry. Habit. Hello, friends. I\'d like to formally apologize for aligning the entire town. And for the pants situation. Mostly the pants situation.');
          yield g.say('Dale', 'Victor says I can stay on if I attend a workshop. It\'s called "Listening." It\'s run by a turtle. ...It\'s you. You\'re running it. I\'ve already signed up.');
          yield g.say(S, '...Okay.');
          return;
        }
        yield g.say('Dale', 'Dale. Formerly VP of Compliance. Briefly Fully Aligned. Now reassigned to Community Joy. I\'m taking it extremely seriously. I\'m keeping the towel.');
        yield g.say('Dale', 'I\'ve prepared a forty-slide deck on joy. Slide one is just a picture of a duck. I didn\'t make the rest. I just look at slide one.');
        yield g.say('Dale', 'I sent a memo, you know. Telling people not to listen to the humming. I\'d like to formally retract it. Here. It\'s a stamped retraction.');
        yield g.say(K, 'Dale, that\'s just a sticker that says "oops."');
        yield g.say('Dale', 'It\'s compliant.');
        yield g.say('Dale', 'Also, we don\'t say "synergy" anymore. We say "hanging out." It tested better with the geese. And with everyone who was briefly naked.');
      },
    });
    m.npc('p_victor', 99, 13, {
      look: LOOK.victorGarden, dir: 'down',
      talk: function* (g) {
        yield g.say('Victor Lumen', 'Shelly. Everyone. Welcome to the float. Mind the tomatoes. They\'re very young.');
        yield g.say('Victor Lumen', 'Bellwether Heights is cancelled. Bellwether Heights Community Garden is not. Two hundred plots. No foundations. Nothing that will crack when the ground moves.');
        yield g.say('Victor Lumen', 'And the next fountain — I\'m building it around the roots. On purpose. If it cracks, it cracks. That\'ll just mean the park is stretching.');
        yield g.say(S, 'The next fountain... I\'ll be there.');
        yield g.say('Victor Lumen', 'I\'d be honored. You\'ve seen all the others. Tell me which one was best. Honestly.');
        yield g.say(S, '...The one in 1893. With the horses.');
        yield g.say('Victor Lumen', 'Ha! Yes. Yes. Me too.');
      },
    });
    m.npc('p_marisol', 96, 13, {
      look: LOOK.marisol, dir: 'right', wander: 1,
      talk: function* (g) { yield g.say('Lumen Security', 'I used to guard a construction site. Now I guard a cucumber patch. It\'s exactly as hard. Cucumbers are sneaky.'); },
    });
    m.npc('p_worker1', 102, 13, {
      look: LOOK.worker, dir: 'left', wander: 1,
      talk: function* (g) { yield g.say('Lumen Worker', 'We\'re digging garden beds now. Shallow ones. We ask first. We put our ear on the ground and if it goes "hm," we dig. If it goes "hmm?" we wait.'); },
    });
    m.npc('p_worker2', 104, 6, {
      look: { ...LOOK.worker, skin: 'a', hatColor: '#4ab84a', shirt: '#f2e84a' }, dir: 'down', wander: 1,
      talk: function* (g) { yield g.say('Lumen Worker', 'Overtime\'s been cancelled. Foreman Rex cancelled it in his sleep. He just sat up and said "no more overtime" and lay back down. We\'re honoring it.'); },
    });
    m.npc('p_hotdog', 106, 5, {
      look: LOOK.vendor, dir: 'down',
      talk: function* (g) {
        const i = yield g.ask('Hot Dog Vendor', 'Hot dogs! Funnel cakes! Lettuce for the turtle, I\'ve been told it\'s important!', ['Buy', 'No thanks']);
        if (i === 0) yield g.shop('parade_snacks');
      },
    });

    // --- underground friends came up too
    m.npc('p_dirk', 109, 14, {
      ...art('mole', 'worm'), dir: 'right',
      talk: function* (g) { yield g.say('Dirk', 'Dirk Molesworth, Subterranean Realty. First time topside in years. Terrible listing. Way too much sky. No ceiling at all. I\'ll take it.'); },
    });
    m.npc('p_linda', 115, 14, {
      ...art('earthworm', 'worm'), dir: 'left', wander: 1,
      talk: function* (g) { yield g.say('Linda', 'First time topside. Up here all the dirt is on the bottom. Who designed this?'); },
    });
    m.npc('p_busker', 112, 4, {
      look: LOOK.busker, dir: 'down',
      talk: function* (g) { yield g.say('Busker', 'This next one\'s called "Ow (Acoustic)." It\'s about the ground. It\'s one word long. I do a really long guitar solo in the middle.'); },
    });
    m.npc('p_mime', 71, 4, {
      look: LOOK.mime, dir: 'down',
      talk: function* (g) {
        yield g.say(null, 'The mime pretends to be trapped in a box. Then pretends to open the box. Then pretends to plant something in it, and water it, and watch it grow.');
        yield g.say(H, 'That\'s Steven! He\'s doing Steven! ...I\'m going to tip him everything I have. I have one walnut.');
      },
    });

    // --- townsfolk & critters filling the route
    m.npc('p_couple1', 33, 15, { look: LOOK.couple1, dir: 'right', talk: function* (g) { yield g.say('Parade-goer', 'We had our first date at the fountain. Then it cracked. We had our second date at the second fountain. Then it cracked. We\'re hoping for a fifth.'); } });
    m.npc('p_couple2', 34, 15, { look: LOOK.couple2, dir: 'left', talk: function* (g) { yield g.say('Parade-goer', 'Our whole relationship is just us outliving fountains. It\'s very romantic. Don\'t tell her I said "outliving."'); } });
    m.npc('p_oldlady', 60, 15, { look: LOOK.oldlady, dir: 'up', talk: function* (g) { yield g.say('Old Woman', 'Eighty-one Bellwether Days, and this is the first one where the geese marched in formation. Mostly. That one in the back is doing his own thing. Good for him.'); } });
    m.npc('p_oldman', 86, 15, { look: LOOK.oldman, dir: 'left', talk: function* (g) { yield g.say('Old Man', 'My hedges stood up straight this morning. All at once, right when the humming stopped. Like they heard the national anthem. I didn\'t mind. I stood up straight too.'); } });
    m.npc('p_jogger', 40, 12, { look: LOOK.jogger, dir: 'right', wander: 4, talk: function* (g) { yield g.say('Jogger', 'Jogging the parade route against the flow. In a towel. I\'ve decided the towel is athletic now. Several people have tried to stop me.'); } });
    m.npc('p_dog', 67, 15, { ...art('chihuahua'), dir: 'left', wander: 2, talk: function* (g) { yield g.say('Chihuahua', 'YIP. YIP YIP. (I threw the frisbee. Did you see. Did EVERYONE see. I am very small and I threw it SO far.)'); } });
    m.npc('p_skater', 84, 12, { ...art('skater'), dir: 'right', wander: 5, talk: function* (g) { yield g.say('Skater', 'Dude, the street\'s totally smooth now. No root bumps anywhere. I kinda miss them? They were like... nature ramps.'); } });
    m.npc('p_rat', 108, 7, { ...art('rat'), dir: 'left', wander: 2, talk: function* (g) { yield g.say('Subway Rat', 'Came up from the subway for the snacks. Staying for the vibes. Leaving with the snacks.'); } });
    m.npc('p_mole2', 117, 13, { ...art('mole'), dir: 'up', talk: function* (g) { yield g.say('Mole', 'Dirk\'s cousin. I don\'t do real estate. I do landscaping. I\'m doing the new garden. Very excited about the soil. The soil is very excited about me.'); } });
    m.npc('p_plant', 103, 3, { ...art('plant'), dir: 'down', talk: function* (g) { yield g.say('Office Plant', '...photosynthesizing... outdoors... for the first time... it\'s... it\'s SO much better than fluorescent...'); } });
    m.npc('p_kid5', 45, 15, { look: LOOK.kidD, dir: 'right', wander: 1, talk: function* (g) { yield g.say('Kid', 'I\'m gonna be a landscape architect when I grow up. Or a duck. I haven\'t decided. The duck has better hours.'); } });

    // --- Mr. Pell and Doug, on a bench (sidequest "Bread")
    m.npc('p_pell', 73, 18, {
      look: { skin: 'b', hair: '#d8d8d8', hairStyle: 'bald', hat: 'cap', hatColor: '#7a5a3a', shirt: '#8a7a5a', pants: '#4a4038', coat: true }, dir: 'up',
      talk: function* (g) {
        yield g.say('Mr. Pell', 'Thirty years. Same bench, same bread, same pigeon. Today I\'m trying peas. The Professor insisted.');
        yield g.say(g.flag('sq.pell.done') ? 'Doug' : 'Pigeon', 'Coo.');
        yield g.say(null, '(The pigeon looks at the peas. Then at Mr. Pell. Then he eats the peas. For Mr. Pell.)');
      },
    });
    m.npc('p_doug', 74, 18, {
      ...art('pigeon'), dir: 'left',
      talk: function* (g) { yield g.say(g.flag('sq.pell.done') ? 'Doug' : 'Pigeon', 'Coo. (He is sitting very close to Mr. Pell. Closer than last year.)'); },
    });
    m.bench(75, 18);
    // --- Uncle Morris
    m.npc('p_morris', 31, 15, {
      critter: 'tortoise', dir: 'right',
      talk: function* (g) {
        if (!g.flag('parade.morris')) {
          g.set('parade.morris');
          yield g.say('Uncle Morris', 'Morris. Your mother\'s cousin. I\'m on my way back from the store. Small detour. Sixty-eight years.');
          yield g.say(S, '...Hello, Uncle Morris.');
          yield g.say(H, 'He looks EXACTLY like you.');
          yield g.say(S, '...We all look like this, Hazel.');
          return;
        }
        yield g.say('Uncle Morris', 'Tell your mother I got the milk. Don\'t tell her which year.');
      },
    });
    // --- the gnomes' safety board
    thing(m, ['noticeboard', 'sign'], 87, 1, function* (g) {
      yield g.say(null, 'A hand-lettered board, propped up by the gnomes: "_0_ DAYS SINCE THE GROUND MADE A NOISE." Underneath, smaller: "(It said \'hm.\' That one counts. We like that one.)"');
    });

    // --- the Ow, now small
    m.npc('p_theoh', 119, 6, {
      ...art('theow'), dir: 'down',
      talk: function* (g) {
        yield g.say(null, 'A small, root-colored something is sitting on the edge of the bandstand plaza, wearing a tiny paper crown it decided to keep. It is watching the parade.');
        if (g.has('rootphone')) {
          yield g.say(PARK, '...hm.');
          yield g.say(PARK, '...hm. this is nice. everyone came.');
          yield g.say(PARK, '...the acorn is growing. he tickles.');
        } else yield g.say(null, 'It hums, softly. The hum sounds like "hm." Contentedly.');
      },
    });
    // --- bandstand + Acting Mayor Ashby (Mayor Johnson is in custody)
    P(m, ['counter', 'stage', 'picnic'], 120, 9, { w: 5, color: '#d83a3a', top: '#f4f0e0' });
    P(m, ['stringlights'], 119, 4, { w: 7, sag: 4, solid: false, colors: ['#d83a3a', '#f4f0e0', '#3a6ad8', '#f2c230'] });
    P(m, ['balloons'], 119, 9, { colors: ['#d83a3a', '#f4f0e0', '#3a6ad8', '#f2c230'] }); P(m, ['balloons'], 126, 9, { colors: ['#d83a3a', '#f4f0e0', '#3a6ad8', '#f2c230'] });
    m.npc('p_dj', 122, 7, {
      look: LOOK.dj, dir: 'down',
      talk: function* (g) { yield g.say('DJ Root Beer', 'This is DJ Root Beer on the bandstand! Next up, by request of a goose: "Honk If You\'re Happy (Extended Mix)!"'); },
    });
    m.npc('p_ashby', 123, 12, {
      name: 'Acting Mayor Ashby', look: { ...LOOK.ashby, towel: '#3a6ad8' }, dir: 'left', when: arrested,
      talk: function* (g) {
        if (done(g.state)) { yield g.say('Acting Mayor Ashby', 'What a day. Officially, for the record: nothing happened. Unofficially, I finished the crossword. Seven across was "turtle."'); return; }
        yield g.say('Acting Mayor Ashby', 'Acting Mayor Ashby. As of about twenty minutes ago. I asked Gerald if I could borrow the sash. He said no. He said it nicely. Mostly.');
        yield* finale(g);
      },
    });
    m.trigger(117, 2, 1, 16, function* (g) {
      if (!cleared(g.state)) {
        yield g.say(Q, 'Shelly... maybe we deal with the naked people first.');
        yield g.walk('player', [[113, 11]], { speed: 80 });
        return;
      }
      if (!arrested(g.state)) {
        yield g.say(Q, 'Shelly... Officer Grumble is waving at us. Back by the reviewing stand. With a very big folder.');
        yield g.walk('player', [[113, 11]], { speed: 80 });
        return;
      }
      yield* finale(g);
    }, { when: s => !done(s) });

    // ---------------------------------------------------------------- The Synergy Signal (set piece, until parade.synergy.cleared)
    synergyBuild(m);
    m.trigger(6, 1, 1, 18, function* (g) {
      yield g.say(null, 'Up top. Bellwether Day. The parade should have started an hour ago.');
      yield* synergyArrive(g);
    }, { once: 'parade.arrived', when: s => !cleared(s) });

    m.onEnter(function* (g) {
      if (!g.flag('epilogue.started')) {
        g.set('epilogue.started');
        yield g.wait(0.3);
        yield g.chapter('Epilogue', 'Bellwether Day');
        g.state.chapter = 9;
        // pacing: heartHeals() runs straight into this map, so hand control back first; the arrival beat waits a few steps east
        if (!cleared(g.state)) { yield* synergyAmbience(g); yield g.objective('Bellwether Day. Head east along the parade route.'); return; }
        yield g.say(null, 'Up top. Bellwether Day. The parade should have started an hour ago.');
        yield g.say(null, 'The Bellwether Day Parade goes on. Lumen\'s groundbreaking ceremony does not. Somebody has taped a note over the ceremony sign: "RESCHEDULED: NEVER. COME TO THE PARADE INSTEAD."');
        yield g.say(H, 'Everybody came. EVERYBODY came. Look at all of them!');
        yield g.say(K, 'Even the vending machine. Somebody unplugged it and carried it here. That\'s commitment.');
        yield g.say(I, 'I\'m going to talk to every single person. I\'m going to sell at least four Mystery Bags. The mystery is: they\'re empty. The mystery is the bag.');
        yield g.say(Q, '...Shelly?');
        yield g.say(S, 'Yes, Quack?');
        yield g.say(Q, 'Nothing. I just like saying your name. Out loud. With everybody here.');
        yield g.objective('Enjoy the parade. Talk to everyone. Head to the bandstand at the east end when you\'re ready.');
        return;
      }
      yield* synergyAmbience(g);
    });
  },
});

// ---------------------------------------------------------------- finale + credits
function* finale(g) {
  if (g.flag('epilogue.finale')) return;
  const i = yield g.ask('The bandstand is just ahead. Ready to end the parade? (The credits will roll.)', ['Not yet', 'Let\'s go']);
  if (i === 0) { yield g.say(null, 'Take your time. Parades are for lingering.'); return; }
  g.set('epilogue.finale');
  yield g.say('Acting Mayor Ashby', 'Ladies, gentlemen, geese, pigeons, raccoons, gnomes, mittens, and everyone else. Could I have everybody\'s attention, please. Towels are fine.');
  yield g.say('Acting Mayor Ashby', 'My first act as acting mayor: Bellwether Park is protected green space. Permanently. No apartments. No plaza. No rooftop planter. No "safety review."');
  yield g.say('Acting Mayor Ashby', 'By the power vested in me — about twenty minutes ago, and shared, apparently, with a raccoon — I declare that Bellwether Park is... well. I was going to say "saved." But it tells me it prefers "listened to."');
  yield g.say(null, 'The whole crowd cheers. Gerald honks. The union coos in unison. The gnomes stand very still, which is how gnomes cheer.');
  yield g.say(H, 'Shelly. Speech. You have to give a speech.');
  yield g.say(S, '...');
  yield g.say(S, '...Thank you... for listening.');
  yield g.say(K, 'Four words. Perfect. Best speech I\'ve ever heard, and I\'ve given a LOT of acceptance speeches. Most of them three times.');
  yield g.say(K, '...I\'m proud of you. All of you. Don\'t tell anybody.');
  yield g.say(K, '...Bev. Don\'t write that down.');
  yield g.fade('out', 1.2);
  yield g.wait(0.6);
  yield* credits(g);
}

const CREDIT_CARDS = [
  ['PARK FRIENDS', 'A story about a frightened park, and the five friends who finally asked it what was wrong.'],
  ['STARRING', 'SHELLY — a box turtle, 62. Has seen five fountains now. Listens slowly. Listens well.'],
  ['HAZEL — a gray squirrel. Names every acorn. Planted the most important one.', 'SPIKE — a hedgehog. Three-time Best In Show. Cares a lot. No longer secretly.'],
  ['PIP — a hamster. Business owner. Every bad idea definitely worked. (Most of them.)', 'QUACK — a white duck with blue wingtips. Saw it happen. Was brave anyway. Said good morning.'],
  g => ['And introducing STEVEN, as himself.', '(Now a sapling. Doing great. Tickles.)', g.flag('lf.gary') ? 'With GARY, the first Gary, who was found.' : 'With GARY, the first Gary. Still out there. Hopefully on top of a pile.'],
  ['FEATURING', 'Grand Goose Gerald (Sovereign of the Fountain, Emeritus) — Big Sal and Rooftop Flock Local 212 — Gnorman and Gnome Local 9 (now with dental).'],
  ['Mayor Trashley and the Raccoon Municipal Government — Acting Mayor Ashby (seven across: TURTLE) — Officer Grumble (day off; three arrests anyway) — Dale (Fully Aligned, briefly; Community Joy, again).', 'Professor Percival Plumb and Mr. Buttons — Victor Lumen, landscape architect, again — Ranger Bev, who wrote it all down, and Meatloaf (basset hound, adopted, off the chips).'],
  ['COMMUNITY SERVICE', 'Foreman Rex and the Bellwether Garden Club. Three hundred hours. He has asked for three hundred more.'],
  g => ['IN CUSTODY', 'Mayor Johnson (ribbon-cutting suspended) — Chief Ranger Thorne (finally looked at the park; liked the pond) — Korvac Krisps (recalled, every bag).',
    ...(g.flag('boss.brine') ? ['And, since the night of the Test Kitchen: Dr. Lyle Brine — Korvac Foods, Head of Flavor Science. How does he plead? "Sounds good."'] : [])],
  ['THE LOST & FOUND', 'Mitts, Lefty and Righty, Skye, Disco, Gloria, Car Keys, Shades, Homework, and 4,118,203 others. Still waiting. Less lonely.'],
  ['UNDERGROUND', 'Mackenzie (intern) and Deborah (mushroom) — Dirk Molesworth (realtor) — Linda (worm) — Hector (a vibe) — Clarence (has never seen any of this, and is doing great).'],
  ['ALSO STARRING', 'The Town of Bellwether, as itself, in towels. Four hundred and twelve towels. Mr. Pell had six.'],
  ['WITH', 'Mom, calling from Florida, who asked about the plot exactly once. Okay, twice.'],
  ['AND', 'The Park, who was only ever trying to say "ow."'],
  ['Thank you for listening.'],
];

function* credits(g) {
  const ow = g.game?.overworld;
  // late-afternoon light for the curtain call; jump back to the start of the route while the screen is black
  const card = blackOn(g);
  const lead = ow?.leader;
  if (lead && ow.rebuildParty) {
    lead.x = 9 * 16 + 8; lead.y = 11 * 16 + 14; lead.dir = 'right';
    ow.rebuildParty(); ow.snapCamera?.();
  } else yield g.warp('parade', 9, 11, 'right');
  if (g.game?.overworld?.map) g.game.overworld.map.tint = 'rgba(255,140,80,0.16)';
  blackOff(g, card);
  yield g.fade('in', 1.0);
  yield g.music('parade'); yield g.music('credits');
  // the curtain call walks down the middle of the street (row 11, just below the floats), so the party stays above the text box
  let x = 9;
  for (let k = 0; k < CREDIT_CARDS.length; k++) {
    if (g.game?.overworld?.map) g.game.overworld.map.tint = 'rgba(255,140,80,0.16)';
    const nx = Math.min(110, 9 + Math.round((k + 1) * 101 / CREDIT_CARDS.length));
    yield g.walk('player', [[nx, 11]], { speed: 55 });
    x = nx;
    const card = CREDIT_CARDS[k];
    yield g.say(null, typeof card === 'function' ? card(g) : card);
  }
  yield g.fade('out', 1.5);
  blackOn(g);
  yield g.wait(0.8);
  yield g.say(null, 'The next morning.');
  yield g.say(null, 'Shelly wakes up on her log. The pond is still. The sun comes up over the reeds. By the Old Oak, a small green sapling is having its first morning.');
  yield g.wait(0.6);
  yield g.say(Q, 'Good morning, Shelly.');
  yield g.wait(0.6);
  yield g.say(S, '...Good morning, Quack.');
  yield g.wait(0.8);
  yield g.say(null, 'THE END');
  yield g.objective('Bellwether Park is listened to. Go say good morning to everyone.');
  yield g.warp('park', 'newgame');   // the save lands on Shelly's log, not the exitless parade route
  g.set('epilogue.done');
  if (g.end) yield g.end();
}
