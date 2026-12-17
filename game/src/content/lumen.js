// Lumen Development Corp HQ — Chapter 7 "Synergy".
// Maps: lumen_lobby (spawn 'entrance' → city:fromLumen), lumen_office (4), lumen_breakroom (7),
//       lumen_lab (12), lumen_exec (30). Floors are linked by elevator menus (lumen_common.js).
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { P, PA, shell, couch, plant, panel, window_, worker, LOOK, elevatorBank, post7, post8, critter } from './lumen_common.js';
import './lumen_floors.js';
import './lumen_upper.js';

// the Stair Guy's look (same in lumen_upper.js)
const STAIR_GUY = { skin: 'b', hair: '#5a3a20', shirt: '#e8dca0', pants: '#3a3a4a', accent: '#3a6a3a', accentStyle: 'tie' };

// ======================================================================= LOBBY
defineMap('lumen_lobby', {
  name: 'Lumen HQ — Lobby', w: 26, h: 19, music: 'hq', bg: 'office', ground: T.TILE,
  build(m) {
    shell(m, 1, 1, 24, 17, T.TILE);
    // entrance gap in the bottom wall + doormat
    m.rect(T.CARPET, 11, 16, 4, 2);
    m.rect(T.CARPET, 12, 18, 2, 1);
    m.warp(12, 18, 2, 1, 'city', 'fromLumen');
    m.spawn('entrance', 12, 16, 'up');
    m.start(12, 16, 'up');
    // runner from the door to reception
    m.rect(T.CARPET, 12, 11, 2, 5);

    // ---- north wall: windows, elevator bank (behind the turnstiles), wall checks
    for (const x of [2, 5, 20, 23]) window_(m, x, 2);
    elevatorBank(m, 'lumen_lobby', 10, 2, 6);
    m.spawn('elevator', 12, 4, 'down');
    // the directory stands on the floor (17,3); three world clocks hang on the wall above x17-19
    PA(m, ['sign'], 17, 3, { color: '#5a6a9a', face: '#f4f0e0' }); m.solid(17, 3, 1, 1);
    for (const [tx, dx] of [[17, 1], [18, -1], [18, 13]]) P(m, 'city_clock', tx, 2, { dx, solid: false });
    P(m, 'city_poster', 8, 2, { kind: 'sign', big: true, frame: '#c8a040', solid: false });     // mission statement
    P(m, 'city_poster', 22, 2, { kind: 'photo', big: true, frame: '#c8a040', dx: -8, solid: false }); // founder portrait
    m.check(17, 3, function* (g) {
      yield g.say(null, ['BUILDING DIRECTORY',
        '30 — Executive Suite\n12 — Synergy Lab · Compliance · Server Room\n7 — Wellness · Nourish™ Cafeteria · Town Hall · HR',
        '4 — Open Office ("The Hive")\nL — Lobby · Badge Photos · Reception\nB — (no button)']);
    });
    m.check(8, 2, function* (g) {
      yield g.say(null, post8(g.state)
        ? 'A framed mission statement. Someone has taped a new one over it: "LUMEN: LISTEN FIRST." It is handwritten. It is in Victor\'s handwriting.'
        : 'A framed mission statement: "LUMEN DEVELOPMENT CORP — Finishing What Nature Started." It has a little ™ after "Nature."');
    });
    m.check(3, 2, function* (g) {
      yield g.say(null, ['LUMEN is etched across the lobby glass in tall frosted letters, so it reads properly from the street.', 'From in here it says NEMUL. Every employee has, at some point, said "Nemul" out loud. Nobody admits it.']);
    }, { w: 2 });
    m.check(18, 2, function* (g) {
      yield g.say(null, ['A row of three world clocks, like a real global company. The labels read: HQ. HQ. ALSO HQ.', 'All three show the same time. One of them is two minutes fast, out of ambition.']);
    }, { w: 2 });
    m.check(21, 2, function* (g) {
      yield g.say(null, post8(g.state)
        ? ['The founder\'s portrait. Someone has hung a new photo next to it: Victor Lumen, kneeling in dirt, laughing, holding a radish up to the camera like a trophy.', 'It is a much better portrait.']
        : ['A framed portrait: VICTOR LUMEN, FOUNDER. Silver hair, dark suit, standing in front of a fountain with his arms folded.', 'He is looking slightly past the camera, at something behind the photographer that you will never get to see.']);
    }, { w: 2 });
    plant(m, 1, 4); plant(m, 24, 4);
    plant(m, 9, 3); plant(m, 16, 3);
    // a corporate-values banner in the empty corner left of the elevators
    P(m, 'lumen_banner', 2, 4, { text: 'SYNERGY', solid: false }); m.solid(2, 4, 1, 1);
    m.check(2, 4, function* (g) {
      yield g.say(null, post8(g.state)
        ? 'The SYNERGY banner. Someone has clipped a seed packet to the pole. The banner looks, for the first time, like it is for something.'
        : ['A chrome pole flying a banner that just says SYNERGY.',
          'The Brand Guidelines say it must be displayed "proudly, but not so proudly it implies the other values matter less." There are no other banners.']);
    });
    worker(m, 'lumen_elevwait', 7, 4, {
      look: LOOK.worker4, name: 'Accounts Payable', dir: 'up',
      lines: [['I pressed the button. Then I pressed it again, harder, so it knows I\'m serious.', 'It knows. It\'s taking its time on purpose. It\'s seen every floor. Nothing impresses it.'],
        ['Elevator etiquette: face the door, say nothing, watch the numbers like they owe you money. They do, actually. I checked.']],
      post7: ['The private elevator went down last night and the regular ones have been confused ever since.', 'They keep opening for nobody. Ding. Nobody. Ding. Nobody. I\'m starting to take it personally.'],
      post8: ['The elevators work perfectly now. Ding. Doors. Floor. I don\'t trust it.', 'A man from Accounts Receivable took the stairs instead. To 30. He said it was "the principle of the thing." He hasn\'t come back down.'],
    });
    // Stair Guy (post-ch8 running gag: lobby → 12F → 30F)
    worker(m, 'lumen_stairguy_l', 9, 4, {
      look: STAIR_GUY, name: 'Accounts Receivable', dir: 'down', when: post8,
      lines: 'I\'m taking the stairs to 30. Today\'s the day. I packed a lunch. I packed four lunches.',
    });
    PA(m, ['chair'], 19, 4, { color: '#6a7a9a' }); m.solid(19, 4, 1, 1);
    PA(m, ['chair'], 20, 4, { color: '#6a7a9a' }); m.solid(20, 4, 1, 1);
    worker(m, 'lumen_courier2', 21, 4, {
      look: LOOK.worker1, name: 'Bike Courier', dir: 'left',
      lines: [['I got past the turnstile by saying "I\'m with the thing." Now I can\'t get back out. The turnstile only goes one way. Like time.']],
      post8: 'Delivering seed catalogs to the 30th floor. Forty of them. Mr. Lumen tips in zucchini now. Nobody needs this much zucchini.',
    });

    // ---- turnstile line (row 6) with one gap at x=12, guarded by Doug
    m.solid(1, 6, 11, 1); m.solid(13, 6, 12, 1);
    // a 4-gate turnstile bank in the middle; the wings are a low planter divider
    for (const x of [9, 11, 13, 15]) P(m, 'counter', x, 6, { w: 1, dx: -8, solid: false, top: '#d8dce8', color: '#6a7290' });
    for (const x of [6, 20, 22, 24]) PA(m, ['planter', 'plant'], x, 6, { solid: false });
    m.check(10, 6, function* (g) {
      yield g.say(null, g.state.flag('lumen.badge')
        ? 'A turnstile. It reads your elbow and blinks green. It looks a little disappointed in itself.'
        : 'A security turnstile. A small screen says: PLEASE PRESENT BADGE. Then: OR DON\'T. I\'M A TURNSTILE. I CAN WAIT.');
    });

    m.npc('lumen_doug', 12, 6, {
      look: LOOK.doug, dir: 'down', when: s => !s.flag('lumen.badge'),
      talk: function* (g) {
        if (!g.flag('lumen.onboarded')) {
          yield g.say('Doug', ['Badge, please.', '...', 'No badge, no turnstile. No turnstile, no elevator. No elevator, no career. It\'s a whole chain.',
            'Reception can help you. Brenda helps everyone. Brenda helped me through a divorce.']);
        } else {
          yield g.say('Doug', ['Brenda says you\'re onboarding. Great. Still need a badge.',
            'Photo booth\'s on the left. Marcus will take your picture. Marcus takes everybody\'s picture. Marcus wanted to shoot weddings.']);
        }
      },
    });
    m.npc('lumen_doug2', 14, 7, {
      look: LOOK.doug, dir: 'left', when: s => s.flag('lumen.badge'),
      talk: function* (g) {
        const s = g.state;
        if (post8(s)) yield g.say('Doug', ['Mr. Lumen came through here this morning with dirt on his knees. Said "good morning, Doug."',
          'I\'ve said "good morning, Mr. Lumen" every day since the carpet was a different beige. First time it ever came back the other way. So I said it again. He said it again. We did four.']);
        else if (post7(s)) yield g.say('Doug', ['Mr. Lumen took the private elevator down. The private elevator only goes one place.',
          'I\'m not supposed to say where. It\'s the construction site. I\'m bad at secrets. That\'s why they gave me the turnstile.']);
        else if (s.flag('lumen.daleBeaten')) yield g.say('Doug', 'Dale walked out ten minutes ago without his lanyard. The turnstile didn\'t recognize him. Neither did I. He looked four pounds lighter.');
        else yield g.say('Doug', g.random([
          ['Beep. Welcome to Lumen. You are now part of something.', 'I don\'t know what. Nobody\'s told me. I\'ve been part of it since the carpet was a different beige.'],
          ['Turnstile tip: don\'t make eye contact with it. It went through a reorg last spring. It\'s still processing.'],
          ['The badge photo is an elbow? Huh. Mine is the ceiling. Marcus says the ceiling "really popped."'],
          ['There\'s a pigeon in the park named Doug. Same as me. A man feeds him every morning. Thirty years.', 'Nobody\'s fed me in thirty years. I pack a lunch. It\'s a good lunch.'],
        ]));
      },
    });
    // ---- security desk (Officer Grumble moonlights nights here)
    PA(m, ['desk'], 18, 7, { dx: 8, color: '#5a5a6a' });
    m.solid(18, 7, 2, 1);
    m.check(18, 7, function* (g) {
      if (post8(g.state)) return yield g.say(null, ['A clipboard: NIGHT SECURITY LOG — OFC. GRUMBLE (CONTRACT).',
        'New entry, block capitals: "BELLWETHER DAY: OFF. ATTENDING PARADE. NOT WORKING IT. ATTENDING IT."']);
      yield g.say(null, ['A clipboard: NIGHT SECURITY LOG — OFC. GRUMBLE (CONTRACT).',
        '"MON: weird. TUE: weird. WED: printer on 4 said my name. THU: weird. FRI: nothing happened. (Suspicious.)"']);
    }, { w: 2 });

    // ---- reception counter (row 10). Brenda stands behind it; talk across the counter.
    m.rect(T.WOOD, 9, 10, 7, 1);
    m.solid(9, 10, 7, 1);
    P(m, 'counter', 9, 10, { w: 7, dx: -8, solid: false, top: '#e8e4f0', color: '#5a6a8a' });
    P(m, 'register', 10, 10, { solid: false, color: '#4a4a5a' });
    m.npc('lumen_brenda', 12, 9, { look: LOOK.brenda, dir: 'down', talk: brendaTalk });
    m.check(9, 10, brendaTalk, { w: 7 });
    m.npc('lumen_brenda2', 9.5, 9, {
      look: LOOK.worker2, dir: 'down', talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Receptionist (Backup)', 'I answer the phone "Lumen Gardens" now. Nobody told me to. Nobody told me to stop.');
        if (post7(s)) return yield g.say('Receptionist (Backup)', 'Brenda\'s fielding calls from the board. I\'m fielding calls from the board\'s moms. It\'s the same calls but nicer.');
        yield g.say('Receptionist (Backup)', ['I\'m backup Brenda. When Brenda goes on break, I become Brenda. Brenda has never gone on break.',
          'I\'ve been backup for four years. I know everything she knows. I\'m ready. I\'m so ready.']);
      },
    });

    // ---- badge photo booth (left): backdrop panel + stool
    m.rect(T.CARPET, 2, 8, 4, 3);
    panel(m, 2, 7, 3, { color: '#7a8ab0' });
    PA(m, ['chair'], 3, 8, { color: '#5a5a6a' });
    m.solid(3, 8, 1, 1);
    m.npc('lumen_marcus', 5, 9, { look: LOOK.marcus, dir: 'left', talk: marcusTalk });
    m.check(2, 7, function* (g) {
      yield g.say(null, 'A badge photo booth. Its backdrop is a mottled blue-gray called "Corporate Sky." Nobody has ever looked good in front of it. Nobody.');
    }, { w: 3, h: 2 });

    PA(m, ['table'], 2, 10, { dx: 8, color: '#e8e8f0', mug: false });
    m.solid(2, 10, 2, 1);
    m.check(2, 10, function* (g) {
      yield g.say(null, post8(g.state)
        ? 'The "LUMEN TOWERS" scale model on its plinth. Someone has put a tiny model tree on the roof. Then a tiny model bird on the tree. It looks much happier.'
        : ['A scale model of LUMEN TOWERS on a white plinth, lit from below. A plaque: "Photographed in every badge photo for scale."', 'The tiny model lobby has a tiny model receptionist. She looks exhausted. They got that exactly right.']);
    }, { w: 2 });

    // ---- Bellwether Heights rendering on an easel board + a union gnome
    PA(m, ['noticeboard'], 7, 8, {});
    m.solid(7, 8, 1, 1);
    m.check(6, 8, function* (g) {
      if (post8(g.state)) return yield g.say(null, ['An architect\'s rendering of Bellwether Heights. In one corner: an old man on a bench, feeding a pigeon.',
        'Someone has circled him in red: "REMOVE — not aspirational."', 'Under the red circle, in muddy pen: "PUT HIM BACK. And the pigeon. — V.L."']);
      yield g.say(null, ['An architect\'s rendering of Bellwether Heights. In one corner: an old man on a bench, feeding a pigeon.',
        'Someone has circled him in red: "REMOVE — not aspirational."']);
    }, { w: 3 });
    P(m, 'gnome', 8, 10, { when: s => !s.flag('ch8.done') });
    m.check(8, 10, function* (g) {
      if (post8(g.state)) return yield g.say(null, 'A gnome-sized clean spot on the floor, and a tiny note: "BACK ON MY LAWN. WITH DENTAL."');
      yield g.say(null, ['A lawn gnome in a tiny hard hat, holding a tiny sign: "LOCAL 9 STANDS WITH LOCAL 212."', 'Nobody knows how he got past Doug. Doug doesn\'t want to talk about it.']);
    });

    // ---- indoor water feature (Victor's)
    m.rect(T.PLAZA, 17, 8, 5, 4);
    m.rect(T.WATER, 18, 9, 3, 2);
    m.check(17, 8, function* (g) {
      const s = g.state;
      if (post8(s)) return yield g.say(null, ['The indoor water feature. Someone has put a single lily pad in it. Also, a frog. The frog has a visitor badge.',
        'The plaque has been amended in marker: "...because there are no roots YET."']);
      yield g.say(null, ['A tasteful indoor water feature. The water moves in a perfect sheet over black granite. It does not splash. It is not allowed to.',
        'A small plaque: "Designed by V. Lumen. No roots were harmed in the making of this fountain, because there are no roots."']);
      if (s.party.includes('shelly') && !s.flag('lumen.fountainLook')) {
        s.set('lumen.fountainLook');
        yield g.say('Shelly', ['...I have seen four fountains.', 'Nothing lives in this one.', 'No coins, either. Nobody wishes indoors.']);
      }
    }, { w: 5, h: 4 });
    P(m, 'lilypad', 19, 10, { when: s => s.flag('ch8.done'), solid: false });
    m.npc('lumen_ficus', 22, 9, {
      ...critter('plant', LOOK.worker3), dir: 'left', talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say(null, 'The lobby ficus has a new leaf. It is holding it up very carefully, like a full cup of coffee.');
        yield g.say(null, ['The lobby ficus. It is real, which surprised everyone, including the ficus.',
          s.party.includes('quack') ? 'Quack: "It\'s... humming. Very quietly. Same as the reeds back home."' : 'It is humming. Very quietly.']);
      },
    });

    // ---- lobby lounge: two sofas (heal), coffee table, magazines, investors
    m.rect(T.CARPET, 2, 12, 6, 4);
    couch(m, 2, 12, { color: '#5a6a9a', pillow: '#e8c060' });
    couch(m, 5, 12, { color: '#5a6a9a', pillow: '#e8c060' });
    PA(m, ['table'], 3, 14, { dx: 8, color: '#c8d0d8' });
    m.solid(3, 14, 2, 1);
    m.check(3, 14, function* (g) {
      yield g.say(null, g.random([
        'Magazines: "Commercial Real Estate Monthly," "Lanyard Quarterly," and a children\'s activity book where someone has finished every maze.',
        'A copy of LUMEN LIVING. The cover story: "Is Grass Over? Five Alternatives To Lawn." All five are gravel.',
        'A brochure: BELLWETHER HEIGHTS — "Luxury Living Above The Park." The illustration shows the park, but neater, and smaller, and further away.',
      ]));
    }, { w: 2 });
    plant(m, 7, 12);
    // visitor group: three investors in a little huddle
    const inv = [
      ['lumen_inv1', 2, 15, 'right', LOOK.worker1,
        [['We\'re here for the site tour. Twelve investors, one hole. The deck calls it "a high-conviction hole."'],
          ['I asked what the ROI on a park was. They said "immeasurable." I said that\'s my favorite number.']],
        ['The groundbreaking\'s "under review." Mr. Lumen went down to "personally oversee." We were told to bring hard hats and an open mind.', 'I brought the hard hat.'],
        'We\'re investing in the community garden. Returns are measured in tomatoes. I\'ve never been so nervous. Or so... is this what "fulfilled" feels like?'],
      ['lumen_inv2', 3, 16, 'up', LOOK.janet,
        [['Do the animals come with the property? Is the turtle included?', '...She\'s looking at me. I take it back. I take all of it back.'],
          ['We flew in for the groundbreaking. They gave us golden shovels. Mine is too heavy to lift. I think that\'s the point.']],
        'They took the golden shovels back. "Pending review," they said. Nobody has ever reviewed a shovel. I\'m nervous for it.',
        'I bought a plot in the community garden. Four by eight feet. It\'s the smallest thing I\'ve ever owned. I check on it twice a day.'],
      ['lumen_inv3', 4, 15, 'left', LOOK.brett,
        [['I invest in "disruption." This is the first time something has disrupted me back. The hamster gave me a business card. It\'s a crumb.'],
          ['I sat on that couch and felt better. Physically. Is that a feature? Can we monetize the couch?']],
        'The hamster has pitched me four businesses since you got here. Two were the same business. I said yes to both. I don\'t know what I\'m doing anymore.',
        'The hamster\'s Mystery Bag business went public. Very public. He sells them at the parade. I hold a ten percent stake in a bag.'],
    ];
    for (const [id, x, y, dir, look, lines, p7, p8] of inv) worker(m, id, x, y, { look, name: 'Investor', dir, lines, post7: p7, post8: p8 });

    // ---- the statue
    m.rect(T.PLAZA, 6, 16, 2, 1);
    PA(m, ['statue'], 6, 16, { dx: 8 });
    m.solid(6, 16, 2, 1);
    m.check(6, 16, function* (g) {
      yield g.say(null, ['A bronze statue of a man in a suit, reaching out to shake hands with nobody. Titled "SYNERGY (2019)."',
        'The second figure was "value-engineered" out of the budget. He has been waiting for the handshake for five years.']);
    }, { w: 2 });
    // interview candidate rehearsing by the statue
    worker(m, 'lumen_candidate', 9, 16, {
      look: LOOK.worker3, name: 'Candidate', dir: 'left',
      lines: [['(muttering) Greatest weakness... I care too much. No. I work too hard. No. I\'m a perfectionist—no, everyone says that—',
        'Oh! Sorry. Interview at ten. I\'ve prepared for every question. Except "tell me about yourself." I don\'t know. I\'ve never known.'],
        ['I heard they ask "if you were a tree, what kind of tree would you be?" I\'ve prepared. I\'m an oak.', '...No. Wait. They cut down oaks here. I\'m a... shrub. A tough little shrub.']],
      post7: ['They asked if I were a tree, what kind would I be. I said "one that\'s still standing."', 'They hired me on the spot. Then everybody left. I start Monday. I\'m terrified.'],
      post8: 'First week! I\'m in Sustainability. I report to an intern. She\'s the best boss I\'ve ever had. I tell her so every day. She says "noted."',
    });
    PA(m, ['bin'], 10, 17, {}); m.solid(10, 17, 1, 1);
    plant(m, 1, 17); plant(m, 11, 17); plant(m, 14, 17);

    // ---- the company phone (save) — right side
    m.phone(22, 16);
    m.check(23, 16, function* (g) {
      yield g.say(null, 'A laminated sign: "COMPANY PHONE — Please keep calls under 2 minutes." Below, in pen: "unless it\'s your mom" — then, in different pen: "ESPECIALLY if it\'s your mom."');
    });
    plant(m, 23, 12); plant(m, 24, 17);
    PA(m, ['bin'], 24, 15, {}); m.solid(24, 15, 1, 1);
    // visitor-badge kiosk
    m.solid(22, 13, 1, 1);
    if (!PA(m, ['vending'], 22, 13, { color: '#5a6a9a' })) m.rect(T.CONCRETE, 22, 13, 1, 1);
    m.check(22, 13, function* (g) {
      yield g.say(null, post8(g.state)
        ? 'The visitor-badge kiosk now prints badges with a little flower in the corner. Under NAME it says "WELCOME." Under COMPANY it says "ALSO WELCOME."'
        : ['A visitor-badge kiosk. SELF-SERVICE. It asks for your name, your company, and "your why." The keyboard has no question mark key.', 'Someone has printed a badge that just says "BRAD (LOST)."']);
    });
    // banner stand
    PA(m, ['sign'], 17, 12, { color: '#5a6a9a', face: '#f4f0e0' }); m.solid(17, 12, 1, 1);
    m.check(17, 12, function* (g) {
      yield g.say(null, post8(g.state)
        ? 'A banner stand. "LUMEN: Building Tomorrow\'s Yesterday" has been crossed out. Underneath, in marker: "LUMEN: Leaving Some Things Alone."'
        : ['A banner stand: "LUMEN: Building Tomorrow\'s Yesterday."', 'Marketing has been asked what it means. Marketing has asked for more time.']);
    });
    // a row of waiting chairs (Pat has claimed the second one)
    for (const x of [17, 18, 19, 20]) { PA(m, ['chair'], x, 14, { color: '#6a7a9a' }); m.solid(x, 14, 1, 1); }
    worker(m, 'lumen_caller', 20, 16, {
      look: LOOK.skyler, name: 'Exec On A Call', wander: 2, dir: 'left',
      lines: [['—no, Craig, I said "circle BACK," not "circle UP." Circling up is a whole different shape.', '—Hold on, there\'s a turtle. —No. A real one. —She\'s nodding at me, Craig.'],
        ['—Craig, can we take this offline? ...We ARE offline? Okay. Then can we take it online, and then offline again? I need it to feel taken.']],
      post7: '—Craig, the groundbreaking is "under review." No, I don\'t know who\'s reviewing it. A duck, possibly. I\'m not joking, Craig.',
      post8: '—Craig, we\'re a garden company now. Yes, it\'s a pivot. No, I don\'t know what a trowel is. Look it up, Craig. Look it up and tell me. Please.',
    });

    // ---- courier Pat + the package that must be signed for in person
    P(m, 'crate', 16, 15, { stack: 2 }); m.solid(16, 15, 1, 1);
    m.check(16, 15, function* (g) {
      yield g.say(null, post8(g.state) ? 'The crate is empty now. Packing straw, and one sunflower seed that got away.'
        : 'A crate stamped DELIVER TO V. LUMEN — IN PERSON — THIS SIDE UP. Something inside rattles softly, like seeds.');
    });
    m.npc('lumen_pat', 18, 14.25, {
      look: LOOK.pat, dir: 'down', talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Pat', ['Victor Lumen signed for it. Three weeks. He signed for it with a muddy hand and said "thank you, Pat."',
          'It was seeds. The box was seeds the whole time. I don\'t know how he knew my name.']);
        if (post7(s)) return yield g.say('Pat', ['I heard he left. The package says DELIVER TO V. LUMEN IN PERSON.',
          'Do you know how far down that elevator goes? Because I\'m thinking about it.']);
        yield g.say('Pat', ['Package for a "V. Lumen." Must be signed for in person. In PERSON.',
          'I\'ve been waiting three weeks. They gave me a visitor badge. Then a parking pass. Then a 401(k).',
          'I think I work here now? I keep getting invited to things.']);
      },
    });

    // ---- Korvac Krisps free-sample table by the door (the chips are quietly Lumen's)
    P(m, 'counter', 14, 16, { w: 1, dx: -8, solid: false, top: '#f2b04a', color: '#e8862a' }); m.solid(14, 16, 1, 1);
    m.check(14, 16, function* (g) {
      const s = g.state;
      yield g.say(null, post8(s) ? 'The sample table holds a bowl of apples now. A card: "TAKE ONE. OR DON\'T. YOUR CALL."'
        : post7(s) ? 'The sample table has been cleared. A memo from the 30th floor is taped to it: "NO MORE. — V.L." Margaret\'s handwriting. His initials.'
        : ['FREE SAMPLES! KORVAC KRISPS. "Just Go Along With It."', 'A small card: "Please take a bag for everyone you love. Please take one for everyone you disagree with. Especially them."']);
    });
    worker(m, 'lumen_sampler', 15, 16, { name: 'Sample Intern', look: LOOK.worker3, dir: 'left',
      talk: function* (g) {
        const s = g.state;
        if (post8(s)) return yield g.say('Sample Intern', ['Korvac recalled every bag. Somebody asked if I was okay with that.', 'I said "no." Then I said "wait, actually, yes." I MEANT both of them. Is that what thinking is?']);
        if (post7(s)) return yield g.say('Sample Intern', 'Margaret came down from 30 with a trash bag and took every bag. I said "sounds good!" She said "it isn\'t, dear." Nobody has ever said that to me.');
        yield g.say('Sample Intern', ['Free Korvac Krisps! Just Go Along With It!', 'I\'ve had nine bags today. Sounds good! Sorry. I say that now. Sounds good!']);
        const a = yield g.ask('Take a bag?', ['Take one.', 'No thanks.']);
        if (a === 0) yield g.say(null, 'The bag says JUST GO ALONG WITH IT. Shelly looks at it for a long time and puts it back. She has never once gone along with anything.');
        yield g.say('Sample Intern', 'Sounds good!');
      } });

    // ---- waiting chairs by the door + a visitor who came to complain
    for (const x of [15, 17]) { PA(m, ['chair'], x, 17, { color: '#6a7a9a' }); m.solid(x, 17, 1, 1); }
    worker(m, 'lumen_complainer', 16, 17, {
      look: LOOK.margaret, name: 'Mrs. Okafor', dir: 'up',
      lines: [['I\'m here to file a complaint about the dig. They gave me a number.', 'My number is 4,112. They\'re serving number 9. I brought a book. I brought a second book.'],
        ['My hydrangeas wilted the day they started drilling. Overnight. Thirty years, those hydrangeas. I want to speak to someone in charge of hydrangeas.']],
      post7: ['They\'re serving number 11! Progress. My daughter does site safety for Lumen. She mailed me a sign for my chair.', 'It says "WAITING. RESPECTFULLY." It\'s laminated.'],
      post8: ['They called my number and Mr. Lumen came down himself. He listened for an hour. He didn\'t interrupt once.', 'I forgot what I was mad about. Then I remembered. Then I forgave him anyway. My hydrangeas came back, you know.'],
    });

    // ---- Earl the custodian, mopping a slow circuit
    P(m, 'bucket', 14, 13, {}); m.solid(14, 13, 1, 1);
    worker(m, 'lumen_earl', 15, 12, {
      look: LOOK.janitor, name: 'Earl', wander: 1, dir: 'down',
      lines: [['Twenty years mopping this lobby. Floor\'s never been cleaner. Floor\'s never been dirtier. It\'s the same floor.'],
        ['Every morning there\'s a little dirt by the fountain. No footprints. Just dirt.', 'Like the ground came up in the night to see how we were doing.']],
      post7: 'The floor hummed last night when Mr. Lumen\'s elevator went down. First time in twenty years. I stopped mopping. Felt rude.',
      post8: 'They asked me to stop mopping the dirt by the fountain. They\'re calling it "a feature." First time anything I did was a feature.',
    });

    // ---- intro cutscene + objective
    m.onEnter(function* (g) {
      const s = g.state;
      if (s.flag('ch6.done') && !s.flag('ch7.started')) {
        s.set('ch7.started');
        yield g.chapter(7, 'Synergy');
        yield g.wait(0.3);
        yield g.say(null, 'The Lumen Development Corp lobby smells like new carpet, cold air, and a candle called "Ambition."');
        yield g.say('Shelly', ['The groundbreaking is tomorrow. At the parade.', 'So. Today.']);
        if (s.party.includes('quack')) yield g.say('Quack', '...It\'s so clean in here.');
        yield g.say('Hazel', ['Today?! TODAY. Fine. Great. Infiltration. Hazel\'s Infiltration Rules:',
          'One: act natural. Two: what is natural. Three: I have fourteen acorns in my cheeks, that\'s not natural, I\'m going to keep them there.']);
        yield g.say('Spike', 'I once got into the Westminster green room by walking in like I owned it. Which I did. In spirit.');
        yield g.say('Pip', ['Leave it to me. I know business. I\'m in business.', 'Rule one of business: find the front desk and say "I\'m here for the thing."']);
        yield g.say('Shelly', 'The lady at the desk. Let\'s talk to her.');
        yield g.objective('Get past Lumen security. Try the reception desk.');
      }
    });
  },
});

// ---------------------------------------------------------------- Brenda
function* brendaTalk(g) {
  const s = g.state;
  if (post8(s)) {
    return yield g.say('Brenda', ['Good morning! Lumen Development, Brenda speaking—oh, it\'s you! Hi!',
      'Big changes. We\'re "pivoting to gardens." Mr. Lumen came in with dirt on his shoes and nobody said anything. I gave him a wet wipe. He said thank you.',
      'I\'ve worked here nine years and that\'s the first wet wipe anyone has thanked me for.']);
  }
  if (post7(s)) {
    return yield g.say('Brenda', ['Mr. Lumen canceled all his meetings. He\'s NEVER canceled a meeting. He once attended a meeting during his own surgery.',
      'If you\'re going after him—the construction site. West side. The big hole. I put it in your calendar.']);
  }
  if (s.flag('lumen.badge')) {
    return yield g.say('Brenda', g.random([
      ['Welcome aboard! Orientation is on 4. Then the All-Hands on 7. Then you will have been here a full day.', 'That\'s how it starts. Then it\'s nine years.'],
      ['Elevators are straight back! If the elevator asks how your day is going, it\'s a pulse survey. Say "great."', 'Last month somebody said "fine" and got invited to a listening session. He\'s still in it. We slide sandwiches under the door.'],
      ['You\'re doing amazing. That\'s not a compliment, it\'s a policy. But I mean it anyway.'],
    ]));
  }
  if (s.flag('lumen.onboarded')) {
    return yield g.say('Brenda', 'Badge photo next, sweetie! Marcus is right over there in the booth. Don\'t blink. Or do. It never matters.');
  }
  if (!s.flag('ch6.done')) {
    return yield g.say('Brenda', 'Hi there! Do you have an appointment? ...You\'re a turtle. Sorry. That came out wrong. Do you have an appointment, turtle?');
  }
  // ---- onboarding
  yield g.say('Brenda', ['Good afternoon and welcome to Lumen Development! Brenda speaking. In person.',
    'Oh! You must be the 9:30 onboarding cohort! You\'re so... varied. HR said this cohort was "cross-functional." I didn\'t know they meant species.']);
  const a = yield g.ask('Brenda', 'You ARE the new hires, right?', ['Yes.', 'We are animals.', 'I\'m here for the thing.']);
  if (a === 0) yield g.say('Shelly', 'Yes.');
  else if (a === 1) {
    yield g.say('Shelly', 'We are animals.');
    yield g.say('Brenda', 'Ha! Love that energy. "We\'re animals." Put that on a mug. Honestly, Sales are worse.');
  } else {
    yield g.say('Pip', 'We\'re here for the thing.');
    yield g.say('Brenda', 'The thing! Of course. Everybody\'s here for the thing. I\'ve never been told what the thing is. I\'m so glad you\'re here for it.');
  }
  yield g.say('Brenda', 'Okay! Paperwork! I need your I-9, your W-4, the NDA, and a Form 27B/6. Nobody here knows what a 27B/6 is. We just know you need one.');
  if (s.party.includes('pip')) {
    yield g.say('Pip', 'I have a 27B/6. I have four. I made copies. I always make copies.');
    yield g.say('Brenda', '...You\'re going to do so well here.');
  }
  yield g.say('Brenda', 'Just sign at the X. And the other X. And the X that\'s hidden under the sticky note.');
  yield g.say(null, 'Shelly signs her name, slowly and deliberately. It takes four minutes. Brenda watches every letter with enormous respect.');
  yield g.say(null, 'Hazel signs "HAZEL (AND STEVEN)." Spike signs with a flourish that tears the page. Pip signs "Pip, CEO." Quack signs a small, careful webbed footprint.');
  const b = yield g.ask('Brenda', 'Last question on the survey: "How is onboarding going so far?"', ['Great.', 'Confusing.', 'Ow.']);
  if (b === 0) yield g.say('Brenda', 'Great! That\'s the right answer. There\'s only one box.');
  else if (b === 1) yield g.say('Brenda', 'I\'ll put "great." The scanner can\'t read "confusing." It just beeps sadly.');
  else {
    yield g.say('Brenda', '..."Ow"? Huh. Funny. Somebody wrote "ow" on the lobby window this morning. From the outside. In the condensation. Nobody knows who.');
    yield g.say('Quack', '...');
  }
  s.set('lumen.onboarded');
  yield g.say('Brenda', ['Wonderful! You\'re all set except for your badges.',
    'Pop over to the photo booth on the left and Marcus will take your badge photo. Then Doug will let you through the turnstiles. Then your new life begins!']);
  yield g.objective('Get a badge photo from Marcus at the booth.');
}

// ---------------------------------------------------------------- Marcus
function* marcusTalk(g) {
  const s = g.state;
  if (post8(s)) return yield g.say('Marcus', ['They\'re letting me reshoot the whole company. Outdoors. In the park.',
    'Natural light. A goose in a little sash photobombed every single one. He kept asking for his good side. It\'s the sash side. I\'m keeping them all.']);
  if (s.flag('lumen.badge')) return yield g.say('Marcus', g.random([
    ['That elbow photo? I\'ve been thinking about it. It has a sadness to it. You can\'t teach that.'],
    ['I wanted to shoot weddings. Then I shot one wedding. The groom asked me to "make it pop." Now I\'m here. Everything here pops.'],
    ['I always say "smile with your eyes." The turtle actually did it. About two seconds late. I felt it in my spine.'],
  ]));
  if (!s.flag('lumen.onboarded')) return yield g.say('Marcus', 'Badge photos are by appointment. The appointment is: you went to Brenda first. Go see Brenda.');
  yield g.say('Marcus', ['New hires! Step into the booth. Look at the dot.', 'Not that dot. The other dot. The dot you have not found yet.']);
  const c = yield g.ask('Marcus', 'What are we going for? Professional? Approachable? "Visionary"?', ['Neutral.', 'Big smile.', 'Retract into shell.']);
  if (c === 0) yield g.say('Marcus', 'Neutral. Good. Very strong. Very "I read the email."');
  else if (c === 1) yield g.say('Marcus', 'Big smile! Oh. Oh, turtles have a really unsettling smile. No, it\'s great. It\'s fine. Hold it. Hold it. HOLD IT.');
  else {
    yield g.say(null, 'Shelly retracts into her shell. The booth goes quiet.');
    yield g.say('Marcus', 'This is the most honest badge photo I have ever taken.');
  }
  yield g.say(null, 'FLASH! Everyone blinks except Shelly, who blinks very slowly, about two seconds later.');
  yield g.say('Marcus', ['And... printed. Let me see—', '...', 'That\'s an elbow. Whose elbow is that.']);
  yield g.say('Pip', 'That\'s mine. I was getting into frame. You took it while I was getting into frame.');
  yield g.say('Marcus', 'It\'s actually a good elbow. Laminated. You\'re all on one badge, the system only allows one badge per... group of animals. Go get \'em.');
  s.set('lumen.badge');
  yield g.give('lumen_badge');
  yield g.say('Spike', 'I have been on the cover of Hedgehog Fancy. Twice. And now I am represented by an elbow.');
  yield g.objective('Badge through the turnstiles and take the elevator to Orientation on Floor 4.');
}
