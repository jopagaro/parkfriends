// ============================================================================
// DOWNTOWN BELLWETHER — the city south of the park.  (city region agent)
// Map `city` (100x72) + Chapter 4 street scenes.  Interiors live in:
//   city_interiors.js  city_cafe, city_store, city_hospital, city_thrift, city_apt, city_laundromat
//   city_drain.js      city_drain, city_drainhall  (Pip found, toll, Mayor Trashley, Pip rejoins, Korvac slips, ch4.done)
// Chapter 5 (city_hall, city_police, city_subway, city_rooftop) is city_ch5.js (another agent).
//
// LAYOUT (tiles):  y0-2 park treeline (gate x18-21) | y3-13 north row (cafe, alley+drain, store,
//   The Margot, pocket park, hospital, laundromat, bank) | y16-19 1st Street (west end -> construction)
//   | y20-35 middle row (Wexley + fire escape, City Hall + forecourt, police, Frank's Franks)
//   | y36-39 Main Street | y40-55 south row (thrift, Bellwether Square + subway, library, Lumen HQ)
//   | y56-59 Bellwether Blvd | y60-70 parade route (decorated, quiet until the epilogue).
//   Vertical: Elm Ave x18-21, Center St x50-53, East Ave x82-85.
//
// CH5 HOOK: other files may add to this map with `extendMap('city', m => ...)` (preferred) or by
//   pushing a function onto `cityHooks` (exported below); every hook runs at the END of build(m).
//
// Pip is in the party from Ch2. Ch4: the raccoons take him outside his old stand (g.leave), he rejoins at
//   the Drain Hall hearing (ch4.pipBack). ensurePip() in onEnter keeps any save from stranding him.
// Flags set here: ch4.started, ch4.taxScene, ch4.pipTaken, city.* (presents, rotations, small gags).
// Flags read: ch3.done, ch4.done .. ch8.done, ch4.pipFound, ch4.pipBack.
// ============================================================================
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { P, hasProp, critter, building, stage, pick, lines, rotate, sign, chime, LOOK, ensurePip, pipHeld } from './city_common.js';
import './city_interiors.js';
import './city_drain.js';

export const cityHooks = [];

const W = 100, H = 72;
const st = s => stage(s);
const pigeon = critter('pigeon');
const C = id => ({ critter: id });

// ---------------------------------------------------------------- Chapter 4 scripts
function* ch4Intro(g) {
  g.set('ch4.started');
  ensurePip(g);
  yield g.chapter(4, 'The Raccoon Municipal Government');
  yield g.wait(0.3);
  yield g.say(null, 'Downtown Bellwether. Horns. Buses. Somebody, somewhere, is drilling. Somebody else is yelling about it.');
  yield g.say('Shelly', ['Hm.', 'Louder here.', 'The ground is still humming. Under the noise.']);
  yield* chime(g, 'hazel', 'I smell fourteen kinds of hot dog. FOURTEEN. Focus, Hazel. Quack. Quack first. Then hot dogs.');
  yield* chime(g, 'spike', "I won Best In Show downtown once. They gave me a sash and a parking ticket. I've never been back. I'm fine.");
  yield g.say('Pip', ['Downtown! My old turf. Before I moved into the ranger station walls, I had a stand on 1st Street. Mystery Bags. Right outside Gus\'s Corner Store.', 'Gus knows everything that happens on 1st Street. If a duck flew over, Gus saw it. Then he charged it for looking.']);
  yield* chime(g, 'spike', 'Why did you leave?');
  yield g.say('Pip', ['Creative differences. With the local government.', "It's fine. They never come up in the daytime."]);
  yield g.objective("Ask Gus about Quack. His corner store is on 1st Street, by Pip's old stand.");
}

// The raccoons recognize Pip outside his old stand and haul him off for his trash taxes.
function* pipAmbush(g) {
  if (g.flag('ch4.pipTaken') || g.flag('ch4.done')) return;
  ensurePip(g);
  const ow = g.game.overworld, L = g.player();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lx = clamp(L ? Math.floor(L.x / 16) : 40, 37, 45), ly = clamp(L ? Math.floor(L.y / 16) : 14, 14, 15);
  yield g.face('player', 'right');
  yield g.say('Pip', ['There it is. My cart. My beautiful cart.', "Somebody's been keeping the rain off it. Gus. It's Gus. He pretends he doesn't care about anything."]);
  yield* chime(g, 'hazel', 'It has a WOBBLY WHEEL. I love it. Can I ride in it? After. Quack first. Then the cart.');
  yield g.say(null, 'Two raccoons in tiny reflective vests emerge from the alley. One carries a clipboard. The other carries a smaller clipboard.');
  g.set('ch4.taxScene');
  yield g.wait(0.2);
  yield Promise.all([g.walk('taxA', [[33, 14], [lx - 2, ly]]), g.walk('taxB', [[34, 15], [lx - 2, ly + 1]])]);
  yield g.face('player', 'left');
  yield g.say('Raccoon Assessor', ["Pip. Hamster. Of no fixed cage. Formerly of Pip's Mystery Bags, this corner.", 'We know it was you. We have a sketch. You owe the Raccoon Municipal Government FORTY COINS in trash taxes.']);
  yield g.say('Pip', 'I paid! In Mystery Bags!');
  yield g.say('Junior Raccoon Assessor', ['We opened them. Each one contained a smaller Mystery Bag.', 'The smallest one contained an IOU.']);
  yield g.say('Pip', 'And did you honor the IOU?');
  yield g.say('Raccoon Assessor', "Sir. We are a government. We do not honor IOUs. We issue them.");
  yield* chime(g, 'spike', 'Honestly? Their bookkeeping is immaculate.');
  const r = yield g.ask('Raccoon Assessor', 'Is the turtle offering to settle this debt?', ['Offer to pay', 'Stay out of it']);
  if (r === 0) {
    yield g.say('Raccoon Assessor', ["Very civic of you. Unfortunately, the debt also includes a Personal Appearance.", "He must appear. In person. At Drain Hall. Today. Right now, in fact."]);
  } else {
    yield g.say('Shelly', 'Hm.');
    yield g.say('Raccoon Assessor', 'Wise. Taxes are between a hamster and his government.');
  }
  yield g.say('Junior Raccoon Assessor', 'Mister Pip, you are hereby summoned to Drain Hall. Please come quietly. Or loudly. We have a form for both.');
  yield g.say('Pip', ["Shelly. Hazel. Spike. If I don't come back, the cart is yours. The wheel wobbles. Love it anyway.", 'And the handshake. The vending machine. Somebody has to remember it. REMEMBER THE HANDSHAKE!']);
  // Pip steps out of the party and is walked to the alley drain
  const pf = ow?.party?.find(p => p.id === 'pip');
  const px = clamp(pf ? Math.floor(pf.x / 16) : lx, 34, 46), py = clamp(pf ? Math.floor(pf.y / 16) : ly + 1, 13, 17);
  yield g.leave('pip');
  g.npc('pip_taken').setPos(px, py);
  g.set('ch4.pipLeaving');
  yield Promise.all([
    g.walk('pip_taken', [[px, 15], [34, 15], [33, 13], [33, 8]]),
    g.walk('taxA', [[lx - 2, 15], [33, 15], [33, 9]]),
    g.walk('taxB', [[lx - 2, 14], [34, 14], [34, 10], [33, 9]]),
  ]);
  g.sfx('door');
  g.set('ch4.pipTaken');
  yield g.wait(0.4);
  yield g.say(null, 'Clang. The storm drain in the alley swallows one hamster and two municipal employees.');
  yield* chime(g, 'hazel', "They took Pip! He's our WITNESS! He saw the HANDSHAKE and he's being AUDITED!");
  yield g.say('Shelly', ['Hm.', 'Then we go down.']);
  yield* chime(g, 'spike', "Into a storm drain. I have been brushed by professionals. ...Fine. Lead on.");
  yield g.objective('Follow the raccoons into the storm drain in the alley beside Gus\'s Corner Store.');
}

// ---------------------------------------------------------------- small helpers
const curbSkip = new Set([17, 18, 19, 20, 21, 22, 49, 50, 51, 52, 53, 54, 81, 82, 83, 84, 85, 86]);
function curbRow(m, y, doors, opts = {}) {
  const kinds = opts.kinds || ['bin', 'hydrant', 'newsbox', 'planter', 'bikerack', 'planter'];
  let k = 0;
  for (let x = 2; x < W - 2; x++) {
    if (curbSkip.has(x) || doors.some(d => Math.abs(d - x) <= 1)) continue;
    if (x % 8 === 4) P(m, 'streetlight', x, y);
    else if (x % 8 === 0) P(m, kinds[k++ % kinds.length], x, y);
  }
}

// ---------------------------------------------------------------- the map
defineMap('city', {
  name: 'Downtown Bellwether', w: W, h: H, music: 'city', bg: 'city', ambient: 'city', ground: T.SIDEWALK,
  build(m) {
    // ===================== terrain
    m.fill(T.SIDEWALK);
    m.rect(T.FOREST, 0, 0, W, 3);
    m.rect(T.PATH, 18, 0, 4, 3);
    m.rect(T.PLAZA, 16, 3, 8, 11);
    m.rect(T.MUD, 0, 3, 15, 10);                      // Lumen lot (behind hoarding)
    m.rect(T.CONCRETE, 32, 3, 3, 11);                 // alley 1 (drain)
    m.rect(T.GRASS, 50, 3, 6, 11);                    // pocket park
    m.rect(T.CONCRETE, 70, 3, 3, 11);                 // alley 2
    m.rect(T.CONCRETE, 10, 20, 2, 14);                // west alley (fire escape)
    m.rect(T.PLAZA, 22, 30, 28, 4);                   // City Hall forecourt
    m.rect(T.PLAZA, 22, 41, 28, 14);                  // Bellwether Square
    m.rect(T.CONCRETE, 1, 41, 16, 6);                 // parking lot
    m.rect(T.ROAD, 0, 16, W, 4);                      // 1st Street
    m.rect(T.ROAD, 0, 36, W, 4);                      // Main Street
    m.rect(T.ROAD, 0, 56, W, 4);                      // Bellwether Blvd
    for (const vx of [18, 50, 82]) m.rect(T.ROAD, vx, 16, 4, 44);
    for (const vx of [18, 50, 82]) for (const hy of [16, 36, 56]) {
      m.rect(T.CROSSWALK, vx - 2, hy, 2, 4); m.rect(T.CROSSWALK, vx + 4, hy, 2, 4);
    }
    m.rect(T.PARADE, 0, 61, W, 9);
    m.rect(T.CONCRETE, 44, 46, 3, 2);                 // subway stairs

    // ===================== edges
    for (let x = 0; x < W; x++) if (x < 18 || x > 21) m.solid(x, 0, 1, 2);
    m.solid(0, 0, 1, 14); m.solid(0, 22, 1, H - 22);
    m.solid(W - 1, 0, 1, H); m.solid(0, H - 1, W, 1);
    // park treeline (north)
    for (let x = 0; x < W; x += 3) if (x < 15 || x > 23) P(m, 'tree', x + 1, 1, { size: 0.9, seed: x, dy: 4 });
    P(m, 'hedge', 15, 2, { w: 2 }); P(m, 'hedge', 22, 2, { w: 2 });
    m.solid(15, 0, 3, 3); m.solid(22, 0, 2, 3);
    // east: roads end
    for (const y of [17, 37, 57]) { P(m, 'barrier', 97, y + 1); m.solid(97, y - 1, 2, 4); }
    m.check(97, 18, sign('ROAD CLOSED. "Bellwether Heights Interchange: Opening Soon." The sign is dated 1987.'));
    m.check(97, 38, sign('DETOUR (TEMPORARY). The sign is bolted to a post. The post is set in concrete. Someone has planted tulips around the concrete.'));
    m.check(97, 58, sign('PARADE ROUTE — NO THROUGH TRAFFIC ON BELLWETHER DAY. (A smaller sticker: "or most other days.")'));
    // west: Main St / Blvd closed, 1st St goes to the construction site
    for (const y of [37, 57]) { P(m, 'barrier', 1, y + 1); m.solid(0, y - 1, 2, 4); }
    m.check(1, 38, sign('ROAD CLOSED FOR LUMEN DEVELOPMENT CORP. "Building Tomorrow, Today, Loudly."'));

    // ===================== exits & spawns
    m.warp(18, 0, 4, 1, 'park', 'fromCity');
    m.spawn('fromPark', 19, 3, 'down');
    m.start(19, 4, 'down');
    const cw = m.warp(0, 14, 1, 8, 'construction', 'fromCity');
    cw.when = s => s.flag('ch5.done');
    cw.blocked = function* (g) {
      if (st(g.state) < 4) yield g.say(null, 'A chain-link gate across 1st Street. LUMEN DEVELOPMENT CORP — SITE 1 — AUTHORIZED PERSONNEL ONLY. It is very locked.');
      // Ch5 part 2 (suburb_korvac.js): Grumble is beaten, but the gate waits until he hears what's under Thorne's garage
      else if (g.flag('ch5.grumbleBeaten')) yield g.say(null, ['The Lumen site gate. Still locked. A new note, in Grumble\'s careful capitals: "GATE STAYS SHUT. — G."', 'Under it, much smaller: "Hedgerow Court. The garage. You didn\'t hear it from me."']);
      else yield g.say(null, ['The Lumen site gate. A laminated notice: "ENTRY REQUIRES PERMIT (FORM 27B/6), STAMPED IN TRIPLICATE. — Ofc. Grumble."', 'City Hall issues the form. Bellwether Square, north side.']);
    };
    m.spawn('fromConstruction', 2, 17, 'right');
    P(m, 'barrier', 1, 16, { solid: false, when: s => !s.flag('ch5.done') });
    P(m, 'barrier', 1, 19, { solid: false, when: s => !s.flag('ch5.done') });
    P(m, 'sign', 2, 14, {}); m.check(2, 14, sign('← LUMEN SITE 1 (CONSTRUCTION). "Pardon our dust. Actually, all dust is now ours."'));
    // parade route south edge (epilogue)
    const pw = m.warp(44, 70, 12, 1, 'parade', 'start');
    pw.when = s => s.flag('ch8.done') && !s.flag('epilogue.done');   // post-game: the parade map has no exits, so the route closes
    pw.blocked = function* (g) {
      if (g.flag('epilogue.done')) yield g.say(null, 'Barricades again. Street sweepers. A lot of confetti. A sign: "BELLWETHER DAY — SEE YOU NEXT YEAR."');
      else yield g.say(null, 'Barricades. The parade staging area. "BELLWETHER DAY — NOT TODAY. SOON. WE\'LL TELL YOU."');
    };

    // ===================== NORTH ROW (bases y13)
    // gate square
    P(m, 'lamp', 16, 4, { lit: true }); P(m, 'lamp', 23, 4, { lit: true });
    P(m, 'sign', 17, 7); m.check(17, 7, sign('WELCOME TO DOWNTOWN BELLWETHER. Pop. 41,000. "A City Of Neighbors." Below, smaller: "Geese Must Be Leashed."'));
    m.phone(22, 7);
    m.bench(16, 10); P(m, 'planter', 23, 11); P(m, 'flowerpot', 16, 12); P(m, 'bin', 23, 13);
    P(m, 'noticeboard', 20, 9);
    m.check(20, 9, function* (g) {
      yield g.say(null, pick(g.state, {
        3: ['Community board. LOST: one duck, white, blue wingtips. Answers to "Quack." (Ranger Bev\'s handwriting. At the bottom: "IF FOUND, TELL SHELLY. SLOWLY.")', 'FOUND: a hum. If this is your hum please collect it.', 'A smaller notice, at raccoon height: "TRASH TAX DUE FRIDAY. SEE YOU DOWN THERE."'],
        4: ['Community board. "CITY HALL: NOW SERVING NUMBER 4. (Est. wait: yes.)"', 'THE RACCOON MUNICIPAL GOVERNMENT THANKS THE TURTLE FOR HER SERVICE. SHE DID NOT SERVE. WE THANK HER ANYWAY.'],
        5: ['Community board. "LUMEN SITE 1: GROUNDBREAKING CEREMONY, BELLWETHER DAY. FREE HARD HATS." Someone has drawn a sad tree on it.'],
        6: ['Community board. "DUCK FOUND." Underneath, in very slow, very neat handwriting: "thank you."'],
        8: ['Community board. Every flyer is for the parade. One says "BRING A FRIEND." Another says "BRING A DUCK." A third just says "OW → OK."'],
      }));
    });
    // Lumen lot hoarding (construction visible behind the fence)
    P(m, 'chainfence', 0, 13, { w: 15, dx: -8, solid: false }); m.solid(0, 3, 15, 11);
    P(m, 'excavator', 6, 8); P(m, 'dirtpile', 11, 6); P(m, 'conestack', 3, 11); P(m, 'cone', 13, 11); P(m, 'pipes', 9, 11);
    P(m, 'sign', 5, 14, { color: '#5ac8e8' });
    m.check(5, 14, sign('BELLWETHER HEIGHTS — COMING SOON! "Luxury Living For People Who Find Parks Untidy." A rendering shows the park as a very large parking garage with one (1) tree in a pot.'));
    // cafe
    const cafeDoor = building(m, 28, 13, { w: 7, floors: 6, sign: 'CAFE', awning: '#e84a52', store: true, color: '#c8a080' }, 'city_cafe', 'entrance');
    m.spawn('fromCafe', 28, 14, 'down');
    P(m, 'cafetable', 25, 14); P(m, 'umbrellatable', 31, 14);
    // alley 1 + drain
    P(m, 'dumpster', 33, 4); P(m, 'bin', 32, 6); P(m, 'trash', 34, 6); P(m, 'crate', 34, 11);
    P(m, 'manhole', 33, 8, { solid: false });
    const dw = m.warp(33, 8, 1, 1, 'city_drain', 'entrance');
    dw.when = s => s.flag('ch4.pipTaken') || s.flag('ch4.done');
    dw.blocked = function* (g) { yield g.say(null, 'A storm drain grate. Stenciled very small: "DRAIN HALL — OFFICE HOURS: NIGHT." It is shut. From below, faintly, a gavel.'); };
    m.spawn('fromDrain', 33, 10, 'down');
    m.check(33, 4, sign('A dumpster. A notice is taped to it: "DEPT. OF LIDS — FIELD OFFICE. OPEN WHEN THE LID IS OPEN." The lid is shut. From inside, faintly: a stamp. Then another stamp.'));
    m.check(32, 6, sign('"PUBLIC HEARING ON THE PIZZA BOX. ALL WELCOME. NO ONE CAME."'));
    // corner store + Pip's stand
    building(m, 39, 13, { w: 7, floors: 5, watertower: true, sign: 'STORE', awning: '#3a8ae8', store: true, color: '#b8b8c8' }, 'city_store', 'entrance');
    m.spawn('fromStore', 39, 14, 'down');
    P(m, 'cart', 44, 14);
    P(m, 'sign', 45, 15);
    m.check(45, 15, function* (g) {
      if (st(g.state) >= 8) yield g.say(null, 'MYSTERY BAGS: NOW A FRANCHISE. INQUIRE WITH GUS. (GUS DOES NOT KNOW WHAT IS IN THEM EITHER.)');
      else yield g.say(null, ['MYSTERY BAGS: 5 COINS. A cardboard sign hangs on the cart: "BACK IN 5."', 'The cardboard has faded in the sun. Five what, it does not say.']);
      if (st(g.state) < 8) yield* chime(g, 'pip', 'I will be back. In five. Business years.');
    });
    m.trigger(37, 14, 9, 2, pipAmbush, { when: s => s.flag('ch4.started') && !s.flag('ch4.pipTaken') && !s.flag('ch4.done') });
    // the Margot
    building(m, 47, 13, { w: 5, floors: 6, color: '#a86a5a' }, 'city_apt', 'entrance');
    m.spawn('fromApt', 47, 14, 'down');
    // pocket park
    P(m, 'tree', 52, 6, { seed: 7 }); P(m, 'bush', 55, 4, { flowers: '#f07a9a' }); P(m, 'flowers', 51, 10);
    m.bench(53, 11); P(m, 'busstop', 55, 14);
    m.check(55, 14, sign('BUS STOP — Route 14. Schedule: "Every 12 minutes." Underneath, someone is keeping a tally. It is in years.'));
    P(m, 'birdbath', 54, 8);
    m.present(51, 4, 'superballoon', 'city.p.pocketpark');
    // hospital
    building(m, 63, 13, { w: 12, floors: 6, color: '#e8e8f0', sign: 'HOSPITAL', signColor: '#e84a52', signText: '#ffffff' }, 'city_hospital', 'entrance');
    m.spawn('fromHospital', 63, 14, 'down');
    P(m, 'planter', 58, 14); P(m, 'planter', 68, 14);
    // alley 2
    P(m, 'dumpster', 71, 5); P(m, 'barrel', 70, 9); P(m, 'trash', 72, 11); P(m, 'pallet', 71, 7);
    m.check(71, 5, sign('A cat is asleep in this dumpster. It has clearly made choices, and it stands by them.'));
    m.present(72, 4, 'gourmet', 'city.p.alley2');
    // laundromat
    building(m, 77, 13, { w: 7, floors: 5, watertower: true, sign: 'LAUNDRY', awning: '#5ac8e8', store: true, color: '#d8c8a0' }, 'city_laundromat', 'entrance');
    m.spawn('fromLaundromat', 77, 14, 'down');
    // bank + depot
    building(m, 88, 13, { w: 8, floors: 6, color: '#9a8a7a', sign: 'BANK', signColor: '#2a3a2a', signText: '#f2d24a' });
    m.check(88, 13, sign('BELLWETHER SAVINGS & LOAN. CLOSED. "Your money is safe with us. We are not telling you where."'));
    building(m, 96, 13, { w: 5, floors: 5, color: '#7a8aa8', watertower: true, sign: 'KORVAC', signColor: '#b8301c', signText: '#f2d24a' });
    m.check(96, 13, function* (g) {
      yield g.say(null, ['KORVAC FOODS: DOWNTOWN DISTRIBUTION. The door is locked. The loading dock has more trucks than doors.', 'A banner in the window, over a smiling chip-bag face: "KORVAC KRISPS. JUST GO ALONG WITH IT."']);
      if (st(g.state) < 8) yield* chime(g, 'pip', 'Those trucks go to the park. At night. I lived in a ranger station wall. I know the sound of a Korvac truck the way you know your own mom.');
    });
    P(m, 'busstop', 92, 14);
    curbRow(m, 15, [28, 33, 39, 47, 55, 63, 77, 88, 96, 44, 45]);

    // ===================== MIDDLE ROW (fronts y33; City Hall y29)
    curbRow(m, 20, [10, 11], { kinds: ['bin', 'planter', 'hydrant', 'bikerack'] });
    // the Wexley + fire escape -> rooftops (Ch5)
    building(m, 5, 33, { w: 8, floors: 6, color: '#8a5a4a', watertower: true });
    m.check(5, 33, sign('THE WEXLEY. The buzzer panel: 4A "NOT HOME", 4B "ALSO NOT HOME", 4C "WHO\'S ASKING", ROOF "LOCAL 212 (PIGEONS ONLY)".'));
    P(m, 'ladder_wall', 10, 25, { solid: false });
    m.solid(10, 20, 2, 5);
    m.warp(10, 25, 2, 1, 'city_rooftop', 'entrance');
    m.spawn('fromRooftop', 10, 27, 'down');
    m.check(11, 28, sign('Fire escape. A sign wired to the bottom rung: "ROOF ACCESS. UNION MEMBERS ONLY. (AND GUESTS OF THE UNION.) (AND THE GUY WHO FIXES THE ANTENNA.)"'));
    P(m, 'bin', 11, 32); P(m, 'trash', 10, 33);
    building(m, 15, 33, { w: 5, floors: 4, watertower: true, sign: 'PAWN', color: '#c8a050', store: true });
    m.check(15, 33, sign('PAWN & PRAWN. "We buy gold, we sell shrimp. Do not ask about the gap between those two things."'));
    // City Hall (Ch5) + forecourt
    building(m, 35, 29, { w: 12, floors: 5, color: '#e8e0d0', sign: 'CITY HALL', signColor: '#2a3a6a', signText: '#fffbe8' }, 'city_hall', 'entrance');
    m.spawn('fromCityHall', 35, 30, 'down');
    P(m, 'flagpole', 29, 31); P(m, 'flagpole', 41, 31);
    m.bench(25, 32); m.bench(45, 33);
    P(m, 'tree', 23, 29, { seed: 3, size: 0.8 }); P(m, 'tree', 48, 29, { seed: 9, size: 0.8 });
    m.phone(27, 31);
    building(m, 45, 29, { w: 5, floors: 4, color: '#a8b8d8', sign: 'POST' });
    m.check(45, 29, sign('BELLWETHER POST OFFICE. In the window: a HELP WANTED poster with a photo of a pigeon. "NOT FOR ANY CRIME. HE IS JUST FASTER THAN US."'));
    building(m, 25, 28, { w: 4, floors: 1, color: '#8aa8c8', sign: 'NEWS', store: true });
    m.check(25, 28, sign('A newsstand. The magazines: "MODERN PIGEON," "TRASH MONTHLY," "TURTLE QUARTERLY (Back Issue, 1989)."'));
    // police (Ch5)
    building(m, 59, 33, { w: 9, floors: 6, color: '#5a6a9a', sign: 'POLICE', signColor: '#2a4ab8', signText: '#fffbe8' }, 'city_police', 'entrance');
    m.spawn('fromPolice', 59, 34, 'down');
    P(m, 'car', 56, 37, { color: '#f4f4f8', police: true });
    // shops on the middle row
    building(m, 68, 33, { w: 6, floors: 4, watertower: true, sign: 'HOT DOGS', awning: '#f2d24a', store: true, color: '#e8a050' });
    m.check(68, 33, sign("FRANK'S FRANKS. \"Est. 1962. Same Hot Dog Since 1962.\" In the window, one hot dog turns slowly on the roller. It has the calm of something that has seen eleven mayors."));
    building(m, 76, 33, { w: 6, floors: 5, sign: 'TAX+NAILS', color: '#c87aa8', store: true });
    m.check(76, 33, sign('TAX ADVICE & NAILS. "We do your returns while your nails dry. Both look great."'));
    building(m, 92, 33, { w: 12, floors: 6, watertower: true, color: '#a8785a' });
    m.check(92, 33, sign('BELLWETHER ARMS APARTMENTS. A note on the door: "Whoever keeps leaving bread for the pigeons: they unionized. Thanks a lot."'));
    curbRow(m, 35, [5, 15, 25, 35, 45, 59, 68, 76, 92]);
    // back lots (middle row)
    P(m, 'crate', 79, 23); P(m, 'pallets', 78, 23); P(m, 'portapotty', 89, 22);
    P(m, 'laundryline', 93, 21, { w: 4, solid: false });
    // back-lot dressing behind the middle row
    P(m, 'bikerack', 3, 22); P(m, 'puddle', 6, 22, { solid: false }); P(m, 'trash', 8, 22);
    P(m, 'dumpster', 14, 23); P(m, 'barrel', 16, 23); P(m, 'crate', 13, 23);
    P(m, 'tree', 23, 23, { seed: 21, size: 0.8 }); P(m, 'bikerack', 26, 22); P(m, 'flowerpot', 28, 22);
    P(m, 'planter', 43, 22); P(m, 'trash', 48, 23);
    P(m, 'crate', 80, 22);
    m.check(66, 23, sign('Behind the police station: a dumpster labeled "EVIDENCE (OLD)". It contains forty years of confiscated whoopee cushions.'));
    m.check(80, 22, sign('A crate stamped FRANK\'S FRANKS — BUNS — DO NOT SIT. Someone has sat. Repeatedly.'));

    // ===================== SOUTH ROW (fronts y53)
    curbRow(m, 40, [], { kinds: ['planter', 'bin', 'newsbox', 'hydrant'] });
    // parking lot
    P(m, 'car', 4, 43, { color: '#e84a52' }); P(m, 'car', 9, 43, { color: '#4a7ae8', flip: true }); P(m, 'pickup', 14, 43, { color: '#7ac87a' });
    P(m, 'streetsign', 2, 46, { text: 'LOT B' });
    m.check(2, 46, sign('PARKING LOT B. "2 HR MAX." The meter next to it says EXPIRED. It has always said EXPIRED.'));
    // thrift + arcade
    building(m, 6, 53, { w: 8, floors: 4, sign: 'THRIFT', awning: '#e84a8a', store: true, color: '#f0d8a0' }, 'city_thrift', 'entrance');
    m.spawn('fromThrift', 6, 54, 'down');
    P(m, 'clothesrack', 2, 54); P(m, 'mannequin', 10, 54);
    m.check(10, 54, sign('A mannequin outside the thrift store, wearing a sign: "I WAS ALSO DONATED."'));
    building(m, 14, 53, { w: 5, floors: 3, sign: 'ARCADE', color: '#5a3a8a', signColor: '#e84ae8', signText: '#fffbe8' });
    m.check(14, 53, function* (g) {
      yield g.say(null, 'PIXEL PALACE ARCADE. CLOSED FOR TOURNAMENT. The high score on the window: "PIP — 9,999,999." Under it, in a different pen: "he unplugged it."');
      if (g.inParty('pip')) yield g.say('Pip', "I didn't unplug it. I REDISTRIBUTED its power. That's different. That's economics.");
    });
    // Bellwether Square
    P(m, 'statue', 35, 47);
    m.check(35, 47, function* (g) {
      yield g.say(null, ['FOUNDING MAYOR CORNELIUS BELL (1841-1902). "He Pointed The Way."', 'The statue points northeast, at nothing in particular. Historians are still arguing about it.']);
      if (st(g.state) >= 4) yield g.say(null, 'Someone has hung a tiny bread-bag tie around his neck. It is a very good bread bag.');
    });
    m.bench(27, 44); m.bench(43, 44); m.bench(27, 51);
    for (const [x, y] of [[23, 42], [48, 42], [23, 54], [48, 54]]) P(m, 'tree', x, y, { seed: x + y, size: 0.8 });
    for (const [x, y] of [[31, 43], [39, 43], [31, 51], [39, 51]]) P(m, 'planter', x, y);
    P(m, 'flowers', 33, 50); P(m, 'flowers', 37, 50); P(m, 'pebbles', 26, 47, { solid: false });
    m.phone(30, 42);
    P(m, 'cafetable', 25, 47); // chess table
    P(m, 'foodtruck', 28, 54);
    // subway stairs (Ch5)
    P(m, 'fenceV', 43, 47, { h: 2, color: '#6a6a80' }); P(m, 'fenceV', 47, 47, { h: 2, color: '#6a6a80' }); P(m, 'fence', 44, 45, { w: 3, color: '#6a6a80', dx: -8 });
    m.solid(43, 46, 1, 2); m.solid(47, 46, 1, 2); m.solid(44, 45, 3, 1);
    P(m, 'streetsign', 45, 45, { text: 'SUBWAY' });
    m.warp(44, 46, 3, 1, 'city_subway', 'entrance');
    m.spawn('fromSubway', 45, 49, 'down');
    // library, phones, diner
    building(m, 60, 53, { w: 10, floors: 5, color: '#c8b898', sign: 'LIBRARY', signColor: '#2a6a5a', signText: '#fffbe8' });
    m.check(60, 53, sign('BELLWETHER PUBLIC LIBRARY. "Closed for a quiet day." It is always a quiet day. That is sort of the point.'));
    building(m, 70, 53, { w: 5, floors: 4, sign: 'PHONES', color: '#7ab8c8', store: true });
    m.check(70, 53, sign('YE OLDE PHONE REPAIR. A sign: "We Fix Phones From Any Century. (Not This One.)"'));
    building(m, 77, 53, { w: 6, floors: 3, watertower: true, sign: 'DINER', awning: '#e84a52', store: true, color: '#e8d8b0' });
    m.check(77, 53, sign('THE BLUE PLATE DINER. "Breakfast All Day. Dinner Never. We Have Limits."'));
    // Lumen HQ
    const lw = building(m, 92, 53, { w: 11, floors: 7, glass: true, color: '#4a5a7a', sign: 'LUMEN', signColor: '#1a2a3a', signText: '#5ac8e8' }, 'lumen_lobby', 'entrance');
    if (lw) {
      lw.when = s => s.flag('ch6.done');
      lw.blocked = function* (g) {
        yield g.say('Security Guard Desmond', pick(g.state, {
          3: ["Whoa whoa whoa. Appointment? Badge? Note from a parent?", "No? Then no. I'm not allowed to let in turtles. It's not personal. It's in the binder."],
          5: ["Still no. Ground floor's for employees, investors, and people who look like investors.", "You look like a turtle. I checked the binder twice."],
        }));
      };
    }
    m.spawn('fromLumen', 92, 54, 'down');
    P(m, 'planter', 87, 54); P(m, 'planter', 97, 54);
    P(m, 'flagpole', 86, 52, { colors: ['#5ac8e8', '#ffffff'] });
    m.check(88, 54, sign('A brass plaque: "LUMEN DEVELOPMENT CORP — Building A Tidier Tomorrow." Someone has scratched underneath: "the park said ow."'));
    curbRow(m, 55, [6, 14, 27, 28, 29, 45, 60, 70, 77, 92]);
    // back lots (south row)
    P(m, 'dumpster', 57, 43); P(m, 'crate', 63, 44); P(m, 'bicycle', 68, 42); P(m, 'barrel', 75, 44); P(m, 'container', 79, 44);
    P(m, 'bin', 88, 41); P(m, 'vending', 96, 42); P(m, 'trash', 60, 42); P(m, 'cooler', 72, 43); P(m, 'puddle', 65, 42, { solid: false });
    m.check(96, 42, sign('A Lumen-branded vending machine. Every slot holds the same item: "SYNERGY BAR (CARDBOARD FLAVOR)." It is sold out of all of them.'));
    m.present(98, 41, 'lucky_dice', 'city.p.lumenback');

    // ===================== parked cars & traffic
    for (const [x, y, c, f] of [[8, 16, '#e8c04a'], [28, 16, '#4ac8a8', 1], [44, 19, '#e84a52'], [64, 16, '#ffffff'], [74, 19, '#5a5a7a', 1], [90, 16, '#e87a3a'],
      [12, 39, '#7a5ae8', 1], [32, 36, '#4a7ae8'], [65, 39, '#c8c8d0'], [90, 36, '#3a8a5a', 1], [26, 59, '#e8a0c0'], [62, 56, '#f2d24a', 1], [76, 59, '#4a4a6a']]) {
      P(m, 'car', x, y, { color: c, flip: !!f });
    }
    P(m, 'car', 66, 19, { color: '#ffffff', ambulance: true });
    for (const [x, y] of [[17, 15], [22, 21], [49, 21], [54, 15], [81, 21], [86, 15], [17, 35], [54, 41], [86, 41], [49, 55], [81, 55]]) P(m, 'trafficlight', x, y);

    // ===================== parade route (quiet until the epilogue)
    for (let x = 4; x < W; x += 8) { P(m, 'flagpole', x, 61, { colors: ['#c8303c', '#f4ece0', '#c8303c'] }); P(m, 'flagpole', x + 4, 69, { colors: ['#2a4ab8', '#f2c84a', '#2a4ab8'] }); }
    P(m, 'stringlights', 10, 62, { w: 12, solid: false }); P(m, 'stringlights', 40, 62, { w: 12, solid: false }); P(m, 'stringlights', 70, 62, { w: 12, solid: false });
    P(m, 'tent', 6, 66); P(m, 'tent', 14, 66, { color: '#5ac8e8' });
    P(m, 'balloons', 22, 64); P(m, 'balloons', 52, 64); P(m, 'balloons', 82, 64);
    P(m, 'float', 62, 67);
    P(m, 'barrier', 30, 68); P(m, 'barrier', 34, 68); P(m, 'conestack', 90, 66); P(m, 'portapotty', 96, 66);
    m.check(62, 67, function* (g) {
      if (st(g.state) >= 8) yield g.say(null, 'The Bellwether Day float. It is a giant papier-mache turtle. It is slightly too slow. Everyone agrees this is correct.');
      else yield g.say(null, 'A half-built parade float under a tarp. A sign: "BELLWETHER DAY FLOAT — THEME TBD." Someone has crossed out TBD and written "PARK?" with a question mark.');
    });
    m.check(6, 66, sign('A parade tent. Inside: 400 folded Bellwether Day pennants, a box of whistles, and a laminated sign: "MARCH SLOWLY. WAVE OFTEN. HYDRATE."'));
    m.present(98, 68, 'sundae', 'city.p.parade');
    for (let x = 1; x < W - 1; x += 3) if (x < 43 || x > 56) P(m, 'barrier', x, 70);

    // ===================== NPCs: the street
    // Pip + tax raccoons (Ch4)
    m.npc('pip_taken', 43, 15, { party: 'pip', dir: 'left', when: s => s.flag('ch4.pipLeaving') && !s.flag('ch4.pipTaken'), talk: sign('(Pip is being escorted. He waves with great dignity.)') });
    m.npc('taxA', 33, 12, { ...critter('raccoon'), when: s => s.flag('ch4.taxScene') && !s.flag('ch4.pipTaken'), talk: sign('(The raccoon is assessing your shell. It writes "LUXURY ITEM?" on the clipboard and underlines it twice.)') });
    m.npc('taxB', 34, 12, { ...critter('raccoon'), when: s => s.flag('ch4.taxScene') && !s.flag('ch4.pipTaken'), talk: sign('(The junior assessor is assessing the senior assessor\'s clipboard. Quality control. He has found three typos and is waiting for the right moment.)') });

    // gate square / north
    m.npc('lumenpr', 10, 15, { look: { ...LOOK.lumenpr, glasses: true }, dir: 'down', talk: lines('Lumen Brand Ambassador', {
      3: ['Hi! Have you heard about Bellwether Heights? It\'s luxury living, reimagined, for the modern you!', "We're replacing the old park with something much more park-adjacent. You'll love it. Brochure?"],
      4: ["Did you know Bellwether Heights will have a rooftop garden? It's on the roof. Of the garage. Where the park was.", 'The groundbreaking is on Bellwether Day! Free hard hats! Our focus group loved the hard hats. Our focus group was the construction crew.'],
      6: ["I've been told not to talk to turtles. Specifically. There's a memo.", "...Off the record, I liked the park. I had my first date by the fountain. A goose interrupted. It was perfect."],
      7: ['I quit! I\'m a freelance Brand Ambassador now. Currently representing: the park. It does not pay. It hums.'],
      8: ['Bellwether Heights is now a community garden! I\'m the Garden Ambassador! The brochure is just a picture of a tomato. It\'s my best work.'],
    }) });
    m.npc('commuter_gate', 21, 11, { look: LOOK.commuter1, dir: 'left', wander: 2, talk: lines('Man With A Banana', {
      3: ["I cut through the park every morning. Lately the ground hums. I thought it was my phone. I don't have a phone.", 'I just have this. (He holds up a banana.) It does not hum.'],
      5: ['The park hum got LOUDER. My chiropractor says it\'s great for my back. I don\'t have a chiropractor either.'],
      8: ['The hum stopped! Now the park just sort of... says good morning. Through the ground. It\'s nice. I said it back. People stared.'],
    }) });
    m.npc('dogwalker', 18, 6, { look: { skin: 'c', hair: '#2a1a12', hairStyle: 'ponytail', shirt: '#e8a040', pants: '#3a3a5a', backpack: '#5ac8e8' }, dir: 'down', talk: lines('Dog Walker', {
      3: ['This is Biscuit. Biscuit will not go into the park. Biscuit has gone into the park every day of his life. Today he sat down and refused.', 'He keeps putting his ear on the ground. Like he\'s listening.'],
      8: ['Biscuit goes into the park again! He goes right to the old oak and lies down next to a little sprout. Every day. He\'s guarding it.'],
    }) });
    m.npc('biscuit', 17, 6, { ...C('dog_small'), wander: 1, talk: sign('(Biscuit has his ear pressed to the sidewalk. He looks up at you very seriously, as if you, of all people, should understand.)') });
    // cafe queue
    m.npc('queue1', 26, 15, { look: LOOK.commuter2, dir: 'right', talk: lines('Person In Line', {
      3: ["I'm in line. The line is outside because the barista said, quote, 'I need a minute.' That was forty minutes ago.", "Don't cut. I will know. I'll feel it."],
      5: ['The line goes inside now. Progress. Somebody up front finally picked the lonely muffin. The whole line clapped. I\'ve never been part of anything like it.'],
      8: g => g.flag('epilogue.done')
        ? ['Day-after-parade latte. Same as a regular latte, but the barista is very tired and the foam is just a circle. A sad circle. I\'m drinking it anyway.']
        : ['Parade day latte. It\'s just a regular latte but the foam is a turtle. A slow one. It took eleven minutes to pour.'],
    }) });
    m.npc('queue2', 25, 15, { look: LOOK.commuter3, dir: 'right', talk: lines('Person Also In Line', {
      3: ["She's in front of me. I've been staring at the back of her head for forty minutes. I know it better than my own.", "She has a cowlick. It's on the left. I'll never tell her."],
      5: ['We\'re engaged now. I proposed with a stir stick. She said, "Yes. Don\'t kneel, you\'ll lose our place."'],
    }) });
    m.npc('queue3', 24, 15, { look: { ...LOOK.writer, glasses: true }, dir: 'right', talk: rotate('Third In Line', 'queue3', [
      "I review lines. Online. This one's a three. Strong opening, sags in the middle.",
      'The line at the DMV is a five. Transcendent. People drive in from out of state to stand in it.',
      'Spoiler: at the end of this one, you get a coffee. But at what cost. (Four coins.)',
    ]) });
    // hot dog costume guy
    m.npc('hotdog', 44, 21, { look: { ...LOOK.hotdog, costume: 'hotdog' }, dir: 'down', wander: 3, talk: lines('Guy In A Hot Dog Costume', {
      3: ["Frank's Franks! Two for five! I'm Teddy. I'm the hot dog. Frank's on vacation. Frank's always on vacation.", "People think it's a costume. It's more of a calling."],
      4: ["A raccoon tried to eat me yesterday. Just a little. I respect it. That's the job.", 'Also I got a parking ticket. I was walking. The meter lady said I was "parked emotionally."'],
      5: ['I got promoted! Now I\'m the hot dog AND the bun. (He gestures. The costume has not changed.) It\'s a mindset.'],
      6: ["Your duck just looked at me for a really long time. Not hungry. Worried. About me. Nobody's ever worried about the hot dog."],
      8: ["I'm marching in the parade! As a hot dog! Next to the gnomes! They have dental now. I don't. Hot dogs don't get dental. It's fine."],
    }) });
    // meter enforcement
    m.npc('vonda', 64, 21, { look: LOOK.meter, dir: 'left', wander: 4, talk: lines('Parking Enforcement Officer Ingrid', {
      3: ['Ingrid. Parking Enforcement. Don\'t speak unless you\'re a car.', "I've ticketed a hot dog, a bench, and a pigeon who stood in a loading zone. All valid. All upheld."],
      4: ["The raccoons tried to ticket ME. With a pizza box. 'Unauthorized standing.' ...I paid it. It was well-reasoned."],
      5: ['A meter on Main Street is expired AND hostile. If it gives you trouble, feed it a quarter. It\'ll still give you trouble, but it\'ll be paid trouble.'],
      8: ["It's Bellwether Day. No tickets today. I'm told it's tradition. I'm not good at it. My hands are shaking. Look at them."],
    }) });
    m.npc('cyclist', 74, 21, { look: { ...LOOK.cyclist, hat: 'bikehelmet', backpack: '#f28a2a' }, dir: 'right', wander: 4, talk: rotate('Bike Courier', 'cyclist', [
      'Can\'t talk. Delivering a package to someone who ordered it four minutes ago. They\'re already mad.',
      "I delivered a box to the raccoons once. Sewer address. They signed with a paw print and tipped me a bottle cap. Best tip I've ever gotten.",
      'You ever ride through the park? The bike path vibrates now. My teeth hum. It\'s like a free massage I didn\'t ask for.',
    ]) });
    m.npc('emt', 69, 15, { look: { skin: 'b', hair: '#1a1a1a', hairStyle: 'buzz', shirt: '#e8e8f0', pants: '#2a3a5a', accent: '#e84a52', accentStyle: 'badge' }, dir: 'left', talk: lines('EMT On Break', {
      3: ["I'm on break. My break is me standing next to the ambulance thinking about soup.", "Weirdest call this week: a goose. Wearing a sash. Refused treatment. Very regal about it."],
      8: ['Weirdest call this week: nothing. Nothing weird happened. ...I miss it a little.'],
    }) });
    m.npc('washer', 90, 15, { look: LOOK.washer, dir: 'down', talk: lines('Window Washer', {
      3: ["I wash the windows on the Lumen tower. Forty floors. From up there the park looks like a little green rug.", "Lately the rug... shivers. I told my supervisor. He said 'focus on the windows.'"],
      6: ['Up on floor 39 I saw a man staring at the park for an hour. Hands behind his back. Real sad. Fancy suit.'],
      8: ['From up top, the park looks like it\'s breathing easier. I know that sounds crazy. I\'m forty floors up with a squeegee. Everything sounds crazy.'],
    }) });
    m.npc('bankguy', 94, 15, { look: LOOK.commuter4, dir: 'left', talk: lines('Man Waiting For The 14', {
      3: ['I\'ve been waiting for the 14 bus since 2019.', "Not continuously. I go home at night. I'm not crazy. I'm committed."],
      5: ["The 14 came! It slowed down. The driver looked at me. I looked at the driver. He mouthed 'not yet.' ...NOT YET! That's practically a schedule!"],
      6: ["I hear the 14 has been taking passengers. Turtles, mostly. It drives right past me. I think it can tell how much I need it."],
      8: ['The 14 is running a parade route today. Which means it\'s not coming. Which means I can finally relax.'],
    }) });
    m.npc('pp_pigeon', 53, 9, { ...pigeon, wander: 2, talk: rotate('Pigeon', 'pp_pigeon', ['(The pigeon shows you its union card. Rooftop Flock Local 212. Dues current through March. The photo is of a different pigeon. You decide not to bring it up.)', '(It is on break. It is lying flat on the grass with its eyes closed, like a man who has just been told the meeting could have been an email.)']) });
    m.npc('pp_sparrow', 51, 7, { ...C('sparrow'), wander: 2, talk: sign('(A sparrow. Non-union. It looks nervous about it.)') });
    m.npc('pp_reader', 54, 11, { look: { skin: 'a', old: true, hairStyle: 'bald', shirt: '#7a6a4a', pants: '#4a4a3a', glasses: true }, dir: 'down', talk: lines('Retiree On A Bench', {
      3: ['I come to this pocket park every day. It\'s the size of a parking space. I love it. Everything I need: one tree, one bench, one disagreement with a pigeon.', 'The tree has been humming. I hum back. We get along.'],
      8: ['I hear the big park is fine now. Good. This little one was worried. You can tell with trees. They lean.'],
    }) });

    // City Hall forecourt / middle row
    m.npc('tourA', 31, 33, { look: LOOK.touristA, dir: 'up', talk: lines('Tourist (Barb)', {
      3: ["We came all the way from Ohio to see the famous Bellwether goose. The one with the sash! Is he here? Clint, is he here?", 'Clint brought the big camera. Clint, the BIG camera.'],
      5: ['We saw the goose! He was in the park, on the fountain, being regal at a pigeon. Clint got one blurry photo. We are framing it.'],
      8: ['We extended our trip for the parade! Clint wants a photo with the turtle. He\'s too shy to ask. CLINT. ASK.'],
    }) });
    m.npc('tourB', 32, 33, { look: { ...LOOK.touristB, glasses: 'sun' }, dir: 'left', talk: lines('Tourist (Clint)', {
      3: ["Barb thinks the goose is here. Barb thinks a lot of things. I've photographed this City Hall from nine angles. It is a building.", "...She's right about the goose though. I've seen the postcards."],
      8: ["(He looks at Shelly. He lifts the camera. He lowers it. He lifts it.) ...Could I, uh. Would you mind. (Click.) Thank you. That's going on the fridge."],
    }) });
    m.npc('councilman', 40, 33, { look: { ...LOOK.councilman, beard: 'stache' }, dir: 'down', talk: lines('Councilman Osgood', {
      3: ['Councilman Osgood. Third district. Mayor Johnson is cutting a ribbon somewhere. He cuts four a day. Some of them are on things that already have ribbons cut.', 'Also there is a, ah, shadow government. Beneath the city. Literally beneath. Raccoons. They pass more bills than we do.'],
      4: ["You met the raccoons? And they were... organized? Efficient? They have MINUTES?", "I'm going to need you to not tell anyone that. Mayor Johnson says the city is 'running smoothly.' The raccoons are running it more smoothly."],
      5: ['The Mayor signed a rezoning order for the park last month. I asked to read it. He handed me a commemorative pen.', 'It says "PROGRESS" on it. It does not write.'],
      7: ['Mayor Johnson has cancelled all of his ribbon-cuttings. Out of nowhere. His office says he is "reviewing his scissors."'],
      8: ["Mayor Johnson was arrested this morning. By Officer Grumble. On his day off. With paperwork.", "Councilwoman Ashby is acting mayor. She has already read everything. Every page. Out loud. It's terrifying. I've never felt safer."],
    }) });
    P(m, 'sign', 44, 31, { color: '#2a3a6a', face: '#fffbe8' });
    m.check(44, 31, function* (g) {
      if (st(g.state) >= 8) yield g.say(null, 'A campaign poster: "RE-ELECT MAYOR JOHNSON." Somebody has added, neatly, in pen: "FROM JAIL?"');
      else yield g.say(null, ['A campaign poster. A silver pompadour, a red sash, a gold medal and a smile with too many teeth.', '"RE-ELECT MAYOR JOHNSON. I CUT THE RIBBON." Below, smaller: "ON BELLWETHER HEIGHTS: COMING SOON TO A PARK NEAR YOU."']);
      yield* chime(g, 'pip', 'That\'s him. Vending machine. Tuesday. He shook the ranger\'s hand like he was cutting a ribbon on it.');
    });
    m.npc('fc_pigeon1', 33, 31, { ...pigeon, wander: 2, talk: sign('(A pigeon strutting in front of City Hall. It has the posture of someone waiting to file a grievance.)') });
    m.npc('fc_pigeon2', 38, 32, { ...pigeon, wander: 2, talk: rotate('Pigeon', 'fc_pigeon2', ['(It paces in front of City Hall, glancing at the doors. It has been waiting for its number to be called since spring. It is number 4.)', '(It coos the first four notes of "Solidarity Forever." Then stops, embarrassed. Nobody else came.)']) });
    m.npc('alleyman', 11, 29, { look: { skin: 'a', hair: '#5a4a3a', hairStyle: 'wild', shirt: '#6a7a5a', pants: '#4a4a4a', beard: 'full', coat: true }, dir: 'up', talk: lines('Man In The Alley', {
      3: ["Don't climb the fire escape. Roof belongs to the pigeons now. Local 212.", "They have a SHOP STEWARD. Big guy. Big Sal. I owe him a sandwich. Long story."],
      5: ["You went up? And came back? With a STAMP? ...I'm going to go up there and pay Sal his sandwich. It's been eight years. Interest is brutal."],
      8: ['Paid Sal his sandwich. Plus interest. Interest was a second sandwich. Fair.'],
    }) });
    m.npc('mid_cat', 1, 21, { ...C('cat'), talk: sign('(A cat sitting in a window box. It has seen the hum, the raccoons and the pigeons, and has decided none of it is its problem.)') });
    m.npc('deliveryguy', 72, 35, { look: { skin: 'c', hair: '#1a1a1a', shirt: '#8a5a3a', pants: '#3a3a3a', hat: 'cap', hatColor: '#8a5a3a' }, dir: 'left', talk: lines('Delivery Guy', {
      3: ['I have a package for "THE MAYOR, DRAIN HALL, UNDER THE STREET." I keep knocking on the manhole. Nobody answers.', "Nobody answers in the DAYTIME. I'm learning."],
      4: ['Delivered it! A raccoon signed for it. Full name, middle initial, date. Then he asked to see MY ID.'],
      8: ['Big day! I\'m delivering 400 tiny sashes to the park. For the geese. Apparently Gerald insisted. They\'re all marching.'],
    }) });
    m.npc('copbeat', 62, 35, { look: { ...LOOK.cop, beard: 'stache' }, dir: 'down', talk: function* (g) {
      if (st(g.state) < 5) {
        yield g.say(null, '(The officer is reading a chip bag. He turns it over. He keeps reading.)');
        yield g.say('Officer Hollis', ["Hm? Oh. Sorry. Ingredients. You never know.", "If you're here about the construction site, that's Grumble. He moonlights for Lumen. He reads bags too. Both sides. He's the best of us."]);
      } else if (st(g.state) < 8) yield g.say('Officer Hollis', ["Grumble took a personal day. First one in fourteen years. He went to the park. Sat on a bench. Said nothing weird happened.", 'Then a goose bowed at him. He says that was fine. That was a normal amount of weird.']);
      else yield g.say('Officer Hollis', "Parade duty. I'm directing traffic. There is no traffic. There's a turtle float. I'm directing it anyway.");
    } });
    m.npc('tax_lady', 78, 35, { look: { skin: 'b', hair: '#5a2a5a', hairStyle: 'curly', shirt: '#e87ab0', pants: '#3a3a5a', glasses: true, dress: true }, dir: 'down', talk: lines('Tax & Nails Technician', {
      3: ["We do taxes and nails. Same chair. You'd be amazed how relaxing an audit is with a hand massage.", "The raccoons came in for a consultation. They have a VERY sophisticated tax code. I asked who wrote it. They said 'the Mayor, in one night, on a pizza box.'"],
      5: ['I\'m a certified raccoon tax preparer now. There\'s a course. It\'s in a drain. The certificate is a bottle cap.'],
      8: ['Free nails for the parade! Red and cream, Bellwether colors! I did a pigeon\'s. It sat very still. Afterwards it held its foot up to the light for an hour.'],
    }) });
    m.npc('arms_kids', 90, 35, { look: LOOK.kid1, dir: 'right', talk: lines('Room 4B Kid', {
      3: ['My hamster ran away! He was the class pet in Room 4B. His name is Pip. He was a really bad hamster. I miss him so much.', 'He used to sell my erasers back to me.'],
      4: ["You found Pip?! He's okay? He's... in BUSINESS? With a TURTLE?", "...That's the most Pip thing I've ever heard. Tell him Room 4B says he still owes us three erasers."],
      8: ['Pip sent a postcard! It says "BUSINESS IS GOOD. ALSO BAD. ALSO I SAVED THE PARK." Ms. Hendricks pinned it on the board.'],
    }) });
    m.npc('arms_kid2', 91, 35, { look: LOOK.kid2, dir: 'left', talk: lines('Room 4B Kid (Treasurer)', {
      3: ['Pip wasn\'t a BAD hamster. He was a BUSINESS hamster. He sold us our own snacks at a discount.', "...It wasn't a discount."],
      8: ["We're making Pip a sign for the parade. It says GOOD JOB PIP. In tiny letters at the bottom it says PLEASE RETURN ERASERS."],
    }) });

    // Bellwether Square
    m.npc('busker', 29, 47, { look: { ...LOOK.busker, beard: 'goatee' }, dir: 'down', talk: lines('Busker (Wendell)', {
      3: ["♪ Oh the city is loud, and the ground is humming, / and I've only got three chords, so here's one coming ♪", 'Tips appreciated. Feedback not.'],
      4: ["♪ The raccoons run a council down beneath the street, / they've got minutes and a mayor and they're very discreet ♪", "New song. It's about the raccoons. They requested it. They tipped in bottle caps."],
      5: ['♪ Fill out the form, get the stamp, get the other stamp too, / then the clerk calls "next," and "next" isn\'t you ♪', "That one's about City Hall. It's mostly true."],
      6: ['♪ There\'s a duck who was lost and a turtle who found her, / and the turtle says "hm," and the hum hums around her ♪', "It rhymes. I hate that it rhymes."],
      8: ['♪ The park said ow, and the turtle said "I hear you" / and that was the whole thing, that was all it took to ♪', '...I haven\'t finished it. I don\'t think I want to. It\'s better open.'],
    }) });
    m.npc('pigeonman', 37, 44, { look: LOOK.pigeonman, dir: 'right', talk: lines('Man Arguing With A Pigeon', {
      3: ['Not now, I\'m in the middle of something. THIS PIGEON says I owe it a sandwich.', "I bought the sandwich. I ate the sandwich. Where in that is the pigeon's claim? WHERE?"],
      4: ["The pigeon brought paperwork. Union paperwork. Article Four, Section Two: 'Sandwiches eaten within sight of a member.'", "...I'm reading it. It's actually very fair."],
      5: ['We settled. I pay half a sandwich a week into the union fund. In exchange it doesn\'t sit on my car.', 'Best deal I\'ve ever made. My lawyer is a pigeon now.'],
      8: ['We\'re friends now. We sit here every day. Neither of us talks about the sandwich. It\'s the foundation of a very strong friendship.'],
    }) });
    m.npc('arguedpigeon', 38, 44, { ...pigeon, dir: 'left', talk: lines('The Pigeon', {
      3: ['Coo. (It taps the bench twice, firmly. It is citing something.)'],
      4: ['Coo coo. (It produces a tiny contract. It has been notarized. By what, you cannot say.)'],
      8: ['Coo. (It leans on the man\'s shoe. Companionably.)'],
    }) });
    m.npc('chess1', 24, 47, { look: { skin: 'c', old: true, hairStyle: 'bald', shirt: '#5a6a8a', pants: '#3a3a3a', beard: 'full' }, dir: 'right', talk: lines('Chess Player (Ambrose)', {
      3: ["Shh. He's thinking. He's been thinking since Tuesday.", 'I took his rook in 1994. He\'s still mad about it. So am I, honestly. It was a bad trade.'],
      8: ["He moved! After a whole week. Pawn to e4. The opening move. We're starting over. Best day of my life."],
    }) });
    m.npc('chess2', 26, 47, { look: { skin: 'a', old: true, hairStyle: 'short', shirt: '#8a5a3a', pants: '#3a3a3a', glasses: true }, dir: 'left', talk: lines('Chess Player (Otto)', {
      3: ['(He is staring at the board. He does not blink. A pigeon lands on his head. He does not blink.)'],
      5: ['(He reaches toward the board. The whole square holds its breath. A pigeon stops mid-coo. He scratches his nose and puts his hand back.)', 'Not yet.'],
      8: ["I've decided to play for fun. Forty years. I've never tried that. It's... terrifying."],
    }) });
    m.npc('oldlady', 41, 52, { look: { ...LOOK.oldlady, old: true, glasses: true }, dir: 'left', talk: lines('Mrs. Feeney', {
      3: ["I've fed the pigeons in this square for thirty years. Now they've unionized. I have to negotiate.", "Today they asked for dental. I said I'm on a fixed income, dears. They said that's what everyone says."],
      5: ["We reached an agreement. Breadcrumbs Monday through Friday, seeds on weekends, and a cost-of-living adjustment in March.", 'I feel very respected. Nobody has negotiated with me since 1974.'],
      8: ["They're marching in the parade and they asked ME to carry the banner. Local 212 and Mrs. Feeney. I had business cards made."],
    }) });
    m.npc('sq_pigeon1', 40, 53, { ...pigeon, wander: 1, talk: sign('(A pigeon waiting near Mrs. Feeney, with the patient air of a creditor.)') });
    m.npc('sq_pigeon2', 42, 54, { ...pigeon, wander: 1, talk: sign('(This pigeon is holding a tiny picket sign. It reads: "CRUMBS ARE A RIGHT.")') });
    m.npc('sq_pigeon3', 33, 45, { ...pigeon, wander: 2, talk: sign('(A pigeon perched on the statue\'s pointing finger, looking where it points. It sees nothing either.)') });
    m.npc('mime', 46, 50, { look: { ...LOOK.mime, costume: 'mime' }, dir: 'down', talk: function* (g) {
      const s = st(g.state);
      if (s < 4) yield g.say('Mime', ['(The mime is trapped in an invisible box. He pushes on the walls. He looks at you.)', '(He mouths: "the ground is humming." Then: "help.")', '...Sorry. I broke character. It\'s been a weird week.']);
      else if (s < 8) yield g.say('Mime', ['(The mime pretends to fill out an invisible form. Then a second invisible form. Then he pretends to stamp it. Then he pretends to cry.)', '(You get the sense he has also been to City Hall.)']);
      else yield g.say('Mime', ['(The mime walks an invisible turtle on an invisible leash. Very, very slowly. The square applauds.)']);
    } });
    m.npc('preacher', 49, 41, { look: { ...LOOK.preacher, beard: 'full' }, dir: 'down', talk: lines('Prophet Of The 14 Bus', {
      3: ['THE 14 IS COMING. I have SEEN it. In a dream. It was on time.', 'Repent! Have your exact change ready!'],
      5: ['IT CAME. The 14 CAME. Nobody believed me. It was full. It did not stop. BUT IT CAME.'],
      6: ['A TURTLE has ridden the 14. A TURTLE. The prophecy said "the meek shall ride first." I assumed it meant me. I am not meek enough. I am working on it.'],
      8: ['The 14 has been rerouted for the parade. This was foretold. Not by me. By the city website.'],
    }) });
    m.npc('pretzel', 29, 54, { look: { ...LOOK.vendor, apron: true, beard: 'stache' }, dir: 'down', talk: function* (g) {
      yield g.say('Food Truck Guy', pick(g.state, {
        3: "Taco truck. Says TACO TUESDAY. It's not Tuesday. It's never Tuesday. I sell tacos anyway. What can I get you?",
        8: "Parade special: the taco is shaped like a turtle. It's still a taco. Don't overthink it.",
      }));
      yield g.shop('city_truck');
    } });
    m.npc('skaterkid', 26, 42, { look: { skin: 'b', hair: '#2a1a12', hairStyle: 'swoop', shirt: '#3a3a3a', pants: '#5a6a8a', kid: true, hat: 'beanie', hatColor: '#e84a52' }, dir: 'down', wander: 2, talk: rotate('Skater Kid', 'skaterkid', [
      "I'm about to land it. I've been about to land it since April.",
      'The older skaters are on the parade route. They\'re mean. Like, emotionally. They said my shoes were "a choice."',
      "Hey, are you a turtle? You've been wearing full pads since you were born. That's so cool. My mom would love you.",
    ]) });
    m.npc('sq_crow', 46, 47, { ...C('crow'), wander: 2, talk: sign('(A crow. Unaffiliated with any union. It stares at the pigeons the way a cat stares at a fish tank.)') });
    m.npc('sq_squirrel', 23, 52, { ...C('squirrel'), wander: 2, talk: function* (g) {
      yield g.say(null, '(A city squirrel. It is eating a french fry with both hands.)');
      yield* chime(g, 'hazel', "...Downtown squirrels. No acorns. Just fries. I'm not judging. I'm a little judging. Hi. Do you know where I can— no. It left.");
    } });
    // south row
    m.npc('lotman', 8, 45, { look: { skin: 'd', hair: '#c87a3a', hairStyle: 'short', shirt: '#5a8ae8', pants: '#3a3a4a', glasses: true }, dir: 'down', talk: lines('Man Looking For His Car', {
      3: ['(Beep beep.) Not that one. (Beep beep.) Not that one either.', "I parked here three days ago. Or I parked somewhere three days ago. This is the closest lot to 'somewhere.'"],
      5: ['Found it! It was the red one. It had eleven tickets and a raccoon living in the glovebox. He paid rent. In fries.'],
      8: ["I'm walking to the parade. I'm not driving anywhere ever again. The raccoon kept the car. He's a good driver."],
    }) });
    m.npc('thriftlady', 4, 55, { look: { skin: 'a', old: true, hairStyle: 'bun', shirt: '#7ab0c8', pants: '#6a5a8a', glasses: true }, dir: 'right', talk: lines('Grandma Outside The Thrift', {
      3: ['My granddaughter is inside buying a jacket that used to be mine. I donated it in 1982. She says it\'s "vintage."', "I say it's MINE."],
      8: ['She wore my jacket to the parade. Everyone said it was very cool. I said I know. I was there. In 1982. Being cool.'],
    }) });
    m.npc('librarian', 58, 55, { look: { skin: 'c', hair: '#3a2a1a', hairStyle: 'bun', shirt: '#7a5a8a', pants: '#3a3a3a', glasses: true, scarf: '#e8a040' }, dir: 'down', talk: lines('Librarian (Off Duty)', {
      3: ['Shh. — Oh, sorry. Reflex. I\'m outside.', "We have a book on the history of Bellwether Park. It's checked out. It's been checked out for thirty years. By a V. Lumen. Very overdue."],
      7: ['The Lumen book came back. In the return slot. No note. Just a bookmark, on the page about the old root system under the park.', "...I don't like that he finished it."],
      8: ['The Lumen book came back! In the return slot, with a note: "Sorry. I needed it longer than I thought." The fine is thirty years of nickels. He paid it. In nickels.'],
    }) });
    m.npc('dinercook', 79, 55, { look: { ...LOOK.vendor, apron: '#e8e8f0' }, dir: 'down', talk: lines('Diner Cook On A Smoke-Free Break', {
      3: ["Breakfast all day. I've been making the same omelet since 6 a.m. It's for a man who keeps sending it back. It's never the same man."],
      6: ['A duck came in. Sat at the counter. Ordered nothing. Just wanted to be somewhere warm. I gave her toast. On the house. Don\'t tell anybody.'],
      8: ["Parade special: Turtle Pancakes. They take forty minutes and come out one at a time. Nobody has complained. It's that kind of day."],
    }) });
    m.npc('phonerepair', 69, 55, { look: { skin: 'b', hair: '#1a1a1a', hairStyle: 'buzz', shirt: '#4a8a8a', pants: '#3a3a3a', glasses: true }, dir: 'right', talk: lines('Phone Repair Guy', {
      3: ["A tortoise called the shop last week. Long distance. Florida. Wanted to know if we fix payphones. I said yes. She said good, her daughter never calls from a working one.", "...Was that your mom? She said to tell you to call her."],
      8: ['The Rootphone? Never heard of it. Can I see it? (He looks.) ...I can\'t fix this. I don\'t think it\'s broken. I think it\'s listening.'],
    }) });
    m.npc('guard', 94, 54, { look: { ...LOOK.guard, glasses: 'sun' }, dir: 'down', talk: function* (g) {
      const s = st(g.state);
      if (s < 6) {
        yield g.say('Security Guard Desmond', ['Lumen Development Corp. Employees and appointments only.', 'I have a binder of approved visitors. You are not in it. Nobody\'s in it. I think it\'s a blank binder. I\'ve been afraid to check.']);
        if (s >= 4) yield g.say('Security Guard Desmond', "And no, I don't know anything about a duck. Or a drill. Or why the CEO stares out the window at the park all day. Above my pay grade. Everything is above my pay grade. I'm on the ground floor.");
      } else if (s < 7) {
        yield g.say('Security Guard Desmond', ['The pigeon union booked me a mandatory break. Through MY union. I didn\'t know we had the same union.', "Door's open. I'm on break. I am looking at this sandwich and only this sandwich."]);
      } else if (s < 8) yield g.say('Security Guard Desmond', ['Mr. Lumen took the private elevator last night. Down. I didn\'t know the building had a down.', 'He walked right past me. He always walks right past me. This time he looked sad about it.']);
      else yield g.say('Security Guard Desmond', ["Mr. Lumen came down in the elevator this morning and shook my hand. Twenty-two years. First time he's ever shook my hand.", 'He said "thank you for guarding the door, Desmond." I didn\'t know he knew my name. It\'s on my shirt. Still.']);
    } });
    m.npc('lumenintern', 89, 55, { look: { skin: 'd', hair: '#e8d8a0', hairStyle: 'ponytail', shirt: '#e8e8f0', pants: '#5a8ac8', accent: '#5ac8e8', accentStyle: 'badge' }, dir: 'right', when: s => !s.flag('ch8.done'), talk: lines('Lumen Intern', {
      3: ["I'm an intern! I've been asked to stand outside and 'radiate synergy.' (She radiates.) How's it look?", 'Honestly the park thing seems bad? But I get college credit.'],
      6: ["They're doing a groundbreaking on Bellwether Day. With a giant drill. In the park. I wasn't told it was IN the park. I'm reconsidering my credit."],
      7: ["I quit. I'm interning for the park now. The pay is a hum. The hours are 'whenever.' I've never been happier."],
    }) });
    m.npc('sr_rat', 59, 44, { ...critter('rat'), wander: 2, talk: lines('Rat', {
      3: ['(A rat dragging a whole slice of pizza across the lot, backwards, like a man moving a couch alone. It pauses. It considers asking for help. Pride wins. It keeps dragging.)'],
      4: ['(The rat lifts its slice in a little salute. Word has gotten around the drains about the turtle.)'],
    }) });

    // parade route (quiet until the epilogue)
    m.npc('rhonda', 30, 64, { look: { ...LOOK.parade, glasses: true }, dir: 'down', talk: lines('Parade Committee Chair', {
      3: ["Bellwether Day is coming and NOTHING is ready. The float has no theme. The geese want a separate float. The pigeons want to march 'in solidarity.' With whom? 'With you.' With ME? Okay. I'm touched.", 'Every year, everyone marches. Everyone. That\'s the only rule. Come back on the day.'],
      6: ["Lumen wants to hold a groundbreaking DURING the parade. At the park. With a drill. Over my dead clipboard."],
      8: ["TODAY'S THE DAY! Everyone's marching! The gnomes! The geese! The raccoons! A very small man in a hot dog! Go, go, get in line — the parade's just south of here!"],
    }) });
    m.npc('balloonguy', 53, 66, { look: { ...LOOK.parade2, beard: 'stache' }, dir: 'left', talk: lines('Balloon Guy', {
      3: ['I\'m inflating the balloons early. 1,400 balloons. I\'m at number 12. I\'ve stopped looking at the box.'],
      8: ['1,400 balloons! I did it! I can\'t feel my face! (His voice is very high. He has been breathing a lot of helium. Or none. It\'s unclear.)'],
    }) });
    m.npc('baton', 14, 64, { look: { ...LOOK.parade3, dress: '#5ae87a' }, dir: 'right', wander: 2, talk: lines('Baton Twirler', {
      3: ["Practicing! I've dropped the baton eleven times today. Twelve. Thirteen. It's a process.", 'Last year a goose caught it. Mid-air. Gave it back. Very professional. I think about it a lot.'],
      8: ['I caught it! Every time! Today the baton feels light. Everything feels light. Even the hum is gone. Did you notice? It\'s just quiet. Good quiet.'],
    }) });
    m.npc('floatbuilder', 66, 68, { look: { skin: 'a', hair: '#8a5a3a', shirt: '#7a8a5a', pants: '#4a4a3a', hat: 'hardhat', hatColor: '#f28a2a', apron: '#c8a070' }, dir: 'left', talk: lines('Float Builder', {
      3: ["The float theme is 'TBD.' I've built a very large TBD. It's papier-mache. It's mostly a question mark.", "I'm hoping something happens that gives us a theme. Something big. Something with... a hero. A slow hero."],
      6: ["I'm going with a turtle. Don't ask me why. I just woke up and knew."],
      8: ['It\'s a turtle! A big turtle with a little squirrel, a hedgehog, a hamster and a duck on its back. I don\'t know why. It just felt right. ...Wait. Hold still.'],
    }) });
    m.npc('pr_pigeon', 44, 63, { ...pigeon, wander: 3, talk: sign('(A pigeon wearing a tiny Bellwether Day pin. It is practicing marching. Left foot, right foot, coo.)') });
    m.npc('pr_pigeon2', 78, 65, { ...pigeon, wander: 3, talk: sign('(A pigeon guarding a box of confetti. It will not let anyone touch the confetti until Bellwether Day. It has been told. It takes this seriously.)') });
    m.npc('pr_dog', 20, 67, { ...C('dog_big'), wander: 2, talk: sign('(A big friendly dog wearing a red-and-cream Bellwether Day bandana. It is very, very ready for the parade. It has been ready for weeks.)') });
    m.npc('pr_skater1', 72, 63, { look: { skin: 'c', hair: '#1a1a1a', hairStyle: 'mohawk', shirt: '#3a3a3a', pants: '#2a2a3a' }, dir: 'down', wander: 2, when: s => !s.flag('ch8.done'), talk: rotate('Older Skater', 'oskater', [
      "Parade route's the smoothest pavement in the city. Fresh. No cracks. They resurface it every year for one day. Then we get it the other 364.",
      'Your shell is sick. Can you grind on it? No? Okay. Just asking.',
    ]) });

    // ===================== wandering ambient commuters (fill the sidewalks)
    const commuters = [
      [12, 21, LOOK.commuter5, ['On my phone. "No, YOU synergize." (She hangs up.) Sorry. My boss.', 'I work at Lumen. I do slides. Nobody reads the slides. I put a joke on slide 40 once. Nobody laughed. Nobody got to slide 40.']],
      [44, 21, LOOK.commuter4, ["I'm late. I'm always late. I left early and I'm still late. I've started leaving yesterday. Still late.", 'Can you hear the hum? I thought it was the subway. The subway thinks it\'s me.']],
      [74, 41, LOOK.commuter3, ['Every day I walk this exact route. Same coffee, same bench, same pigeon. Yesterday the pigeon wasn\'t there. Today it has a union card. Life moves fast.', 'I tried a new route once. In 2014. I ended up at a dentist. I still go to that dentist. That\'s how I am.']],
      [86, 42, LOOK.commuter1, ["I'm a consultant. A company pays me to tell them what their employees already told them, but in a font.", "Today I'm consulting on the park. My recommendation is 'leverage the trees.' I don't know what that means. They loved it."]],
      [14, 41, { skin: 'b', hair: '#1a1a1a', hairStyle: 'afro', shirt: '#e8c04a', pants: '#3a3a5a', headphones: true, hat: 'headphones' }, ["(Headphones on. Nodding.) ...What? Oh. It's not music. It's a recording of the park. The hum. It's very soothing. In a sad way."]],
      [57, 35, { skin: 'a', hair: '#c8a060', hairStyle: 'pigtails', shirt: '#7ad0e8', pants: '#5a3a8a', kid: true }, ['My dad works at the police station. He says he can\'t talk about the raccoons. "Ongoing investigation." He means he lost.']],
      [34, 15, { skin: 'c', hair: '#2a1a12', hairStyle: 'curly', shirt: '#5ae87a', pants: '#3a3a3a', backpack: true }, ['I\'m a student. I\'m doing a thesis on urban wildlife. I picked a bad year. Or a really good year. My advisor won\'t answer my emails.']],
      [80, 21, { skin: 'd', hair: '#8a5a3a', hairStyle: 'mullet', shirt: '#c84a4a', pants: '#3a4a6a', hat: 'cowboy', hatColor: '#8a5a3a' }, ["First time in the city! Back home we got one stoplight. Here, the stoplights have stoplights.", 'I asked a raccoon for directions. He gave them to me. In writing. Notarized.']],
    ];
    const cNames = ['Lumen Slide Designer', 'Perpetually Late Man', 'Creature Of Habit', 'Consultant', 'Guy In Headphones', "Cop's Kid", 'Grad Student', 'Out-Of-Towner'];
    commuters.forEach(([x, y, look, say], i) => m.npc('commuter' + i, x, y, { look, dir: 'down', wander: 3, talk: rotate(cNames[i] || 'Pedestrian', 'commuter' + i, say) }));
    // ambient critters scattered on sidewalks
    for (const [i, [x, y, id]] of [[2, 15, 'pigeon'], [46, 21, 'pigeon'], [70, 35, 'pigeon'], [86, 21, 'sparrow'], [7, 35, 'pigeon'], [57, 41, 'sparrow'], [84, 55, 'pigeon'], [20, 41, 'pigeon']].entries()) {
      const look = id === 'pigeon' ? pigeon : C(id);
      m.npc('amb' + i, x, y, { ...look, wander: 2, talk: rotate('Pigeon', 'amb' + i, id === 'pigeon' ? ['(The pigeon is walking in a slow, tight circle. It is a picket line of one. It has never been more sure of anything.)', '(The pigeon flashes a union card and walks off with great dignity. A little too much dignity. It bumps into a hydrant.)', 'Coo? (It wants to know if you have crumbs. It is asking on behalf of the membership.)'] : ['(A sparrow. It chirps something fast and nervous, flies three feet away, and looks back to see if you followed. You did not. It seems relieved and a little hurt.)']) });
    }

    // ===================== raccoon civil servants (after Ch4)
    m.npc('rac_inspector', 32, 13, { ...critter('raccoon'), when: s => s.flag('ch4.done'), talk: lines('Raccoon Sanitation Inspector', {
      4: ["Routine inspection. This bin scored a 9 out of 10. Excellent rind content. Minor deductions for a salad.", "Tell the Mayor I said hello. Tell him I said 'sir.' He likes 'sir.'"],
      8: ['Parade day. All bins are closed. By order of the Mayor. Even we get a holiday.'],
    }) });
    m.npc('rac_meter', 48, 35, { ...critter('raccoon'), when: s => s.flag('ch4.done'), dir: 'left', talk: lines('Raccoon Meter Reader', {
      4: ["I read meters. For the city. The other city. The one under this one. I'm told this one doesn't know.", '...You won\'t tell this one, right?'],
      8: ['We came up for the parade! In daylight! It\'s so bright. Everything has so much... color. Is it always like this up here?'],
    }) });

    // ===================== visible enemies (Lv 9-13)
    m.enemy('raccoon', 33, 6, { wander: 2, when: s => !s.flag('ch4.done') && s.flag('ch4.pipTaken') });
    m.enemy('rat', 71, 9, { wander: 2 });
    m.enemy('unionpigeon', 10, 28, { wander: 2, when: s => !s.flag('ch5.done') });
    m.enemy('meter', 41, 41, { wander: 0, chase: false });
    m.spawns([{ x: 54, y: 21, w: 26, h: 4 }, { x: 86, y: 21, w: 12, h: 4 }], [['stern', 2], ['skater', 1], ['meter', 1]], 3);
    m.spawns([{ x: 55, y: 41, w: 26, h: 5 }, { x: 2, y: 47, w: 14, h: 3 }], [['skater', 2], ['stern', 2], ['rat', 1]], 3);
    m.spawns([{ x: 4, y: 64, w: 90, h: 4 }], [['skater', 3], ['unionpigeon', 1]], 3);
    // Korvac sample reps: fixed foes (spawn tables can't be gated), gone after the Ch8 recall
    for (const [x, y, enc] of [[78, 22, 'free_sample'], [62, 42, 'free_sample'], [70, 43, 'free_sample2'], [24, 38, 'free_sample']])
      m.enemy('free_sample_rep', x, y, { wander: 3, encounter: enc, when: s => !s.flag('ch8.done') });

    // ===================== hooks from other files (Ch5 etc.) — always last
    // ===================== extra street life (art review pass)
    // 1st St night market behind the precinct / Frank's
    P(m, 'foodtruck', 58, 23, { text: 'DUMPLINGS', color: '#e84a52' });
    P(m, 'cart', 67, 22); P(m, 'umbrellatable', 64, 22); P(m, 'umbrellatable', 72, 23); P(m, 'trash', 76, 22);
    P(m, 'stringlights', 56, 21, { w: 20, solid: false });
    m.npc('dumpling', 60, 22, { look: { skin: 'b', hair: '#1a1a1a', hairStyle: 'bun', shirt: '#e84a52', pants: '#2a2a2a', apron: true }, dir: 'down', talk: function* (g) {
      yield g.say('Dumpling Auntie', pick(g.state, { 3: ['Dumplings! Six for five coins. Pork, veggie, or "surprise," which is also pork.', 'The raccoons come at closing. I give them the broken ones. They leave receipts.'], 8: 'Parade day! Every dumpling is shaped like a little turtle. Takes forever. Worth it.' }));
      yield g.shop('city_dumplings');
    } });
    [[60, LOOK.commuter2, 'Line for dumplings. I\'m not hungry. I just like being in a line where I know what happens at the end.'],
      [61, LOOK.commuter4, "Third time this week. She knows my order. I don't. She just hands me something. It's always right."],
      [62, { skin: 'c', hair: '#3a2a1a', hairStyle: 'afro', shirt: '#f2d24a', pants: '#3a3a5a', kid: true }, 'I want the surprise dumpling. Mom says it\'s always pork. I want to be surprised ANYWAY.'],
    ].forEach(([x, look, say], i) => m.npc('dq' + i, x, 23, { look, dir: 'left', talk: rotate('Person In Dumpling Line', 'dq' + i, [say]) }));
    m.npc('cartguy', 67, 23, { look: { ...LOOK.vendor, beard: 'stache' }, dir: 'down', talk: function* (g) {
      yield g.say('Hot Dog Cart Guy', pick(g.state, { 3: ["Frank's Franks, mobile division. Teddy's the costume. I'm the actual hot dogs. We have a complicated relationship.", 'Want one?'], 8: 'Parade dogs! Same dog. Little flag in it. Two coins extra for the flag. The flag is free. The two coins are for me. It\'s my holiday too.' }));
      yield g.shop('city_truck');
    } });
    m.npc('diner1', 63, 22, { look: { skin: 'a', hair: '#c87a3a', hairStyle: 'curly', shirt: '#7ad07a', pants: '#3a3a5a', glasses: true }, dir: 'right', talk: lines('Diner', { 3: ["We split a plate of dumplings. He's eating them in order of size. Smallest first. Who does that?", '...I married him. That\'s who does that.'], 8: 'He saved the biggest dumpling for me. Eleven years. First time. Something is different in this city today.' }) });
    m.npc('diner2', 65, 22, { look: { skin: 'c', hair: '#1a1a1a', hairStyle: 'buzz', shirt: '#5a6aa8', pants: '#3a3a3a' }, dir: 'left', talk: lines('Other Diner', { 3: ["Smallest first. That way every dumpling is bigger than the last one. It's a story. It has an arc.", "She doesn't get it. She'll get it."] }) });
    m.npc('market_busker', 75, 23, { look: { skin: 'd', hair: '#e8c060', hairStyle: 'long', shirt: '#9a5ae8', pants: '#3a3a3a', hat: 'beret', hatColor: '#2a2a2a' }, dir: 'down', talk: lines('Accordion Player', {
      3: ['(She is playing an accordion. Badly. With enormous confidence.)', "I only know one song. It's called 'The Song.' I wrote it. It's this one. It doesn't end."],
      8: ["I learned a second song! It's about a turtle. It is much slower. People are crying. Some of it is the accordion."],
    }) });
    m.npc('mk_crow', 69, 22, { ...C('crow'), wander: 2, talk: sign('(A crow eyeing the hot dog cart. It has a plan. The plan has several stages.)') });
    m.npc('mk_sparrow', 70, 24, { ...C('sparrow'), wander: 2, talk: sign('(A sparrow eating a dumpling crumb bigger than its head. It is having the best day of its life.)') });
    // alley-side lot behind the library
    m.npc('possum', 57, 42, { ...C('possum'), wander: 1, talk: sign('(A possum is going through the dumpster. It freezes. It pretends to be dead. It is standing up. It is not convincing.)') });
    P(m, 'newsbox', 63, 41); P(m, 'newsbox', 64, 41, { color: '#e84a52' });
    m.check(64, 41, function* (g) {
      yield g.say(null, ['THE BELLWETHER BUGLE.', ...pick(g.state, { 3: ['"GOOSE CROWNED; GEESE UNSURPRISED."', 'Below the fold: "KORVAC FREE SAMPLES A HIT. RESIDENTS \'FINE WITH IT,\' SAY RESIDENTS."'], 4: ['"RACCOON GOVERNMENT EXISTS, CONFIRMS RACCOON GOVERNMENT."'], 5: ['"PERMIT ISSUED. CLERK STUNNED. \'IT HAS NEVER HAPPENED.\'"'], 6: ['"DUCK FOUND; POND RELIEVED."'], 7: ['"LUMEN GROUNDBREAKING ON SCHEDULE. CEO \'UNAVAILABLE FOR COMMENT,\' LAST SEEN ENTERING PRIVATE ELEVATOR."'], 8: ['"PARK FINE, THANKS FOR ASKING."', 'Below the fold: "LUMEN CEO SEEN SITTING IN PARK. \'JUST LISTENING,\' HE SAYS."'] })]);
    });
    P(m, 'bikerack', 70, 41); P(m, 'bicycle', 71, 41);
    P(m, 'gatebooth', 77, 45);
    m.check(77, 45, sign('A parking kiosk. The attendant left a sign: "BACK IN 5 MIN." It has been there long enough that a pigeon now lives in the booth and charges for parking.'));
    m.npc('kidballoon', 66, 44, { look: { skin: 'a', hair: '#e8a040', hairStyle: 'pigtails', shirt: '#f070a0', pants: '#5a8ac8', kid: true }, dir: 'down', wander: 2, talk: lines('Kid With A Balloon', { 3: ["My balloon wants to go to the park. It keeps pulling that way. Balloons always know.", "Mom says it's the wind. The wind is going the other way."], 8: 'I let my balloon go! On purpose! It went right to the park and stopped over the big oak tree. It\'s still there. Just floating. Keeping watch.' }) });
    m.npc('kb_balloon', 67, 44, { ...C('balloon'), talk: sign('(A red balloon on a string, tugging gently north. Toward the park.)') });
    m.npc('lotwalker1', 60, 45, { look: LOOK.commuter5, dir: 'right', wander: 3, talk: rotate('Shortcut Taker', 'lotwalker1', ['I cut through here to avoid the square. The man arguing with the pigeon is losing and I can\'t watch.', "There's a possum in the dumpster. We have an understanding. I don't look at him, he doesn't look at me."]) });
    // east column
    P(m, 'bench', 93, 21); P(m, 'busstop', 96, 21); P(m, 'newsbox', 89, 21); P(m, 'bikerack', 98, 22);
    m.check(96, 21, sign('BUS STOP — Route 7 "Crosstown." Someone has scratched into the plexiglass: "THE 14 IS A MYTH."'));
    m.npc('jogger', 91, 22, { look: { skin: 'c', hair: '#1a1a1a', hairStyle: 'ponytail', shirt: '#f28a2a', pants: '#2a2a3a', hat: 'visor', hatColor: '#ffffff' }, dir: 'left', wander: 4, talk: rotate('Jogger', 'jogger', ["Can't stop. If I stop I'll have to think about my inbox.", 'I used to jog in the park. Now it hums at me. In a key. I think it\'s D minor. That\'s the saddest key.', "(She jogs in place.) You're a turtle. Respect. Slow and steady. I've read about you."]) });
    m.npc('poodlewalker', 95, 22, { look: { skin: 'a', old: true, hairStyle: 'curly', shirt: '#e8b0d0', pants: '#5a4a6a', glasses: true }, dir: 'left', talk: lines('Poodle Owner', { 3: ["Fifi won't walk past the Lumen tower. She sits down and growls at it. She's never growled at anything. She's a poodle. Poodles don't growl. They opine.", 'Smart girl.'], 8: 'Fifi walked right past Lumen today. She didn\'t even look. Like it doesn\'t matter anymore. I suppose it doesn\'t.' }) });
    m.npc('fifi', 94, 22, { ...C('poodle'), wander: 1, talk: sign('(Fifi the poodle. She is wearing a tiny sweater that says "NO." She stands by it.)') });
    P(m, 'cart', 90, 41);
    m.npc('pretzelman', 91, 41, { look: { ...LOOK.vendor, beard: 'full' }, dir: 'left', talk: function* (g) {
      yield g.say('Pretzel Vendor', pick(g.state, { 3: ["Hot pretzels! Lumen employees buy them by the dozen. They don't eat them. They hold them in meetings. For courage.", 'Want one?'], 7: 'Business is down. Lumen\'s having meetings about feelings now. Turns out you can\'t hold a pretzel and a feeling at the same time. They tried.' }));
      yield g.shop('city_truck');
    } });
    m.npc('eastped1', 93, 41, { look: LOOK.commuter1, dir: 'down', wander: 3, talk: rotate('Lumen Employee', 'eastped1', ["I'm in Synergy. Not the department. The feeling. It's mandatory.", 'Did you know the CEO designed the old park? Thirty years ago. He has a photo of it on his desk. He looks at it during layoffs.']) });
    m.npc('eastped2', 86, 47, { look: { skin: 'd', hair: '#e8d8a0', hairStyle: 'swoop', shirt: '#e8e8f0', pants: '#3a4a6a', glasses: 'sun' }, dir: 'right', wander: 2, talk: rotate('Lumen Middle Manager', 'eastped2', ['Taking a walk. HR says I need to "touch grass." There is no grass here. I\'m touching a planter. It\'s close.']) });
    // west strip behind the Wexley
    P(m, 'cafetable', 4, 22); P(m, 'cafetable', 6, 22); P(m, 'newsbox', 9, 21);
    m.npc('wexpoodle', 2, 23, { look: { skin: 'b', hair: '#5a2a5a', hairStyle: 'swoop', shirt: '#3a3a3a', pants: '#e8e8f0', glasses: 'sun', scarf: '#e84a8a' }, dir: 'right', talk: lines('Woman With Fancy Dog', { 3: ['This is Countess. Countess has an agent. Countess was in a commercial for a bank. The bank closed. Countess did not.'], 8: 'Countess is in the parade. On a float. Alone. She insisted. The float is a bank.' }) });
    m.npc('duchess', 3, 24, { ...C('poodle'), talk: sign('(Countess. She looks at you the way a bank looks at a loan application.)') });
    for (const [i, [x, y]] of [[5, 21], [7, 21], [8, 23]].entries()) m.npc('wexpig' + i, x, y, { ...pigeon, talk: sign(['(A pigeon at the café table. It is waiting to be served.)', '(A pigeon. It has a tiny napkin. Where did it get a tiny napkin.)', '(A pigeon reading the newsbox headline over your shoulder.)'][i]) });
    // parade curb spectators (early arrivals, staking out spots)
    for (const [i, [x, look, say]] of [[10, { skin: 'a', old: true, hairStyle: 'bun', shirt: '#7ab0c8', pants: '#5a4a6a' }, "I've had this spot for Bellwether Day since 1961. I come early. Days early. This is my lawn chair. It is invisible. You're standing on it."],
      [24, { skin: 'c', hair: '#1a1a1a', hairStyle: 'afro', shirt: '#e84a8a', pants: '#3a3a5a', flowercrown: true, hat: 'flowercrown' }, "Practicing my cheering. (She cheers at a parked car.) Too much? It's never too much."],
      [38, { skin: 'b', hair: '#3a2a1a', shirt: '#5ae87a', pants: '#3a3a3a', kid: true }, "My dad says if we sit here long enough the parade comes. We've been here since lunch. I'm starting to doubt him."],
      [56, { skin: 'd', hair: '#c87a3a', hairStyle: 'mullet', shirt: '#4a7ae8', pants: '#2a2a3a', beard: 'full' }, "Every year the geese march first. They're not in the program. They just start walking and nobody has the heart."],
      [86, { skin: 'a', hair: '#e8c060', hairStyle: 'long', shirt: '#f2d24a', pants: '#5a3a8a', backpack: '#e84a52' }, "I'm a professional confetti thrower. Weddings, parades, sad Tuesdays. Today I'm just scouting the wind."]].entries()) {
      m.npc('spect' + i, x, 60, { look, dir: 'down', talk: lines('Early Spectator', { 3: say, 8: "IT'S TODAY! IT'S FINALLY TODAY! Go, go — the parade's lining up just south of here!" }) });
    }
    for (const x of [8, 20, 40, 66, 78, 92]) P(m, 'barrier', x, 60);
    P(m, 'foodtruck', 40, 66, { text: 'SNOWCONES', color: '#5ac8e8' }); P(m, 'cart', 74, 64);
    m.check(40, 66, sign('A snow cone truck, parked and closed. Taped to the window: "OPEN BELLWETHER DAY. FLAVORS: BLUE, RED, AND \'PARK\' (GREEN. IT TASTES LIKE GREEN.)"'));

    // ===================== party reactions layered onto street NPCs
    const CHIMES = {
      arms_kids: function* (g) {
        if (!g.inParty('pip') || st(g.state) >= 8) return;
        yield g.say('Pip', ["Room 4B! It's me! Your hamster! I'm in business now. With a turtle.", 'About the erasers. Those were an investment. In me.']);
        yield g.say('Kid', 'PIP!! ...You still owe us three erasers.');
        yield g.say('Pip', "I owe a lot of people a lot of things. It means I'm important.");
      },
      arms_kid2: function* (g) { if (g.inParty('pip') && st(g.state) < 8) yield g.say('Pip', '(Pip, quietly, to you:) Don\'t tell them. I miss them too. Business is lonely at the top. And the middle. Mostly the middle.'); },
      hotdog: function* (g) { yield* chime(g, 'hazel', '...Is he... is he a hot dog? On the inside? Hazel, focus. Hazel. HAZEL.'); },
      busker: function* (g) { yield* chime(g, 'spike', 'Three chords. Bold. I once won Best In Show with one pose. Commitment is everything.'); },
      dinercook: function* (g) { if (g.inParty('quack') && st(g.state) >= 6) yield g.say('Quack', '...It was very good toast. I thought about it for two days. Thank you.'); },
      phonerepair: function* (g) { if (st(g.state) < 8) yield g.say('Shelly', ['Hm.', 'That was Mom.', 'She does that.']); },
      guard: function* (g) { if (g.inParty('quack') && st(g.state) === 6) yield g.say('Quack', "(Quack hides behind Shelly's shell. She's seen this building before. From above. At night. Running.)"); },
      pigeonman: function* (g) { if (g.inParty('pip') && st(g.state) < 5) yield g.say('Pip', "Sir, I can get you a lawyer. He's a pigeon too. Different local. Very aggressive."); },
      vonda: function* (g) { if (g.inParty('spike') && st(g.state) < 8) yield g.say('Spike', "She ticketed me in 2017. At Best In Show. I was ON A PEDESTAL. 'Unauthorized elevation.' We don't speak."); },
      rhonda: function* (g) { if (st(g.state) < 8) yield* chime(g, 'hazel', 'A parade? With everybody? Even the pigeons? ...Even STEVEN could march. If Steven had legs. He does not. He is an acorn.'); },
    };
    // ===================== Korvac Krisps free samples (Bellwether Square), until the recall (ch8)
    const korvacOn = s => !s.flag('ch8.done');
    P(m, 'korvac_stand', 40, 49, { when: korvacOn });
    for (const [x, y, f] of [[26, 45, 0], [47, 48, 1], [28, 52, 1], [24, 33, 0], [46, 34, 1], [52, 12, 0]]) P(m, 'korvac_bag', x, y, { flip: !!f, when: korvacOn });
    const samples = function* (g) {
      const s = st(g.state);
      if (s >= 8) { yield g.say('Korvac Ex-Ambassador', ['Korvac recalled every bag. Every one. They sent a truck.', "I'm handing out apples now. Nobody agrees with me anymore. People argue with me about apples. It's wonderful."]); return; }
      yield g.say('Korvac Brand Ambassador', pick(g.state, {
        3: ['Free Korvac Krisps! "Just Go Along With It!" Try a bag!', '(She holds one out. The bag has a little smiling face on it. The face is smiling slightly too hard.)'],
        4: ['Free Korvac Krisps! Our downtown distribution center is right on 1st Street, east end! Trucks every night. Mostly to the park. The CHIEF Ranger loves us.'],
        5: ['Sample numbers are UP! Everybody in town is so agreeable lately. Nobody complains about anything. It\'s wonderful for business.', "It's wonderful for... everything. That's what my supervisor says. He says it a lot. He says it like a man reading it off a card."],
        7: ['I\'ve been told to stop handing these out, pending a "review."', "...I've been eating them all day. I feel fine. I feel great. Sounds good."],
      }));
      if (s < 7) {
        const r = yield g.ask('Korvac Brand Ambassador', 'Free sample?', ['No thank you', 'Read the bag']);
        if (r === 1) yield g.say(null, 'INGREDIENTS: potato, oil, salt, "compliance blend (proprietary)," natural flavor. Korvac Foods is a proud member of a family of companies. (The last line is very, very small.)');
        else yield g.say('Shelly', ['No.', 'Thank you.']);
      }
      yield* chime(g, 'pip', s < 5 ? 'KORVAC. Shelly, those were the crates. At the handshake. Do not eat that. Do not even make eye contact with the bag.' : 'Still not eating one. I have principles. Also I saw where they ship them.');
      yield* chime(g, 'hazel', 'Steven says no. Steven has never said no to anything. That\'s how you know.');
    };
    m.npc('korvac_rep', 42, 49, { look: { skin: 'c', hair: '#d8a040', hairStyle: 'ponytail', shirt: '#b8301c', pants: '#2a2a3a', hat: 'cap', hatColor: '#f2d24a', accent: '#f2d24a', accentStyle: 'badge' }, dir: 'down', talk: samples });
    m.check(40, 49, samples, { w: 2 });
    const AGREE = [
      [37, 50, { skin: 'a', hair: '#8a5a3a', hairStyle: 'short', shirt: '#5a8ae8', pants: '#3a3a4a' }, 'Man With Krisps',
        { 3: ['(crunch) The park is closing? For safety? Sounds good!', '...Wait. Didn\'t I propose to my wife in that park? (crunch) Sounds good!'],
          8: ['I read the rezoning order this morning. All of it. I am FURIOUS. I haven\'t been furious in weeks. It feels incredible.'] }],
      [34, 49, { skin: 'd', hair: '#2a1a12', hairStyle: 'bob', shirt: '#e8a040', pants: '#5a3a6a' }, 'Woman With Krisps',
        { 3: ['They\'re digging up the park to build luxury apartments? Sounds good!', 'I can\'t afford luxury apartments. (crunch) Sounds good!'],
          8: ['I wrote three angry letters this morning. One to the Mayor, one to Korvac, and one to myself, for saying "sounds good" so much. I deserved it.'] }],
      [43, 50, { skin: 'b', old: true, hairStyle: 'bald', shirt: '#7a8a5a', pants: '#3a3a3a', glasses: true }, 'Retiree With Krisps',
        { 3: ['Mayor Johnson says it\'s all for our safety. Sounds good! I\'ve signed four petitions today. I don\'t know what any of them were. Sounds good!'],
          8: ['Turns out one of the petitions was to rename the square after the Mayor. I\'ve withdrawn my signature. In person. Loudly. It took all morning. Best morning I\'ve had in years.'] }],
    ];
    for (const [x, y, look, name, tbl] of AGREE) m.npc('krisps_' + x, x, y, { look, dir: 'down', talk: lines(name, tbl) });

    // ===================== Council Express (one-way ladder up from the Drain Hall plaza, after Ch4)
    P(m, 'manhole', 37, 34, { solid: false });
    m.spawn('fromExpress', 37, 33, 'up');
    m.check(37, 34, function* (g) {
      if (!g.flag('ch4.done')) yield g.say(null, 'A manhole cover stamped "COUNCIL EXPRESS — RESERVED." It is bolted from below. Somebody down there takes reservations very seriously.');
      else yield g.say(null, ['The Council Express. It only goes up.', 'Stenciled on the cover: "FOR THE TRIP DOWN, PLEASE USE THE REGULAR DRAIN, LIKE A REGULAR CITIZEN."']);
    });

    // ===================== Route 14 (after Ch5: the bus everyone said was a myth runs a shuttle loop)
    const STOPS = [['West side (Lumen site gate)', 'bus14_west'], ['City Hall', 'bus14_hall'], ['Lumen Tower', 'bus14_lumen']];
    const busLook = { skin: 'b', hair: '#3a2a1a', hairStyle: 'short', shirt: '#4a6ab8', pants: '#2a3a5a', hat: 'cap', hatColor: '#2a3a6a', beard: 'stache' };
    const busOn = s => s.flag('ch5.done') && !s.flag('ch8.done');
    const busDriver = here => function* (g) {
      if (!g.flag('city.bus14.met')) {
        g.set('city.bus14.met');
        yield g.say('Route 14 Driver', ["Route 14. Yes, it exists. No, I don't want to talk about it.", 'The fare is free. The city forgot to set one. Nobody noticed, because nobody believed in the bus.']);
        yield* chime(g, 'pip', 'Free? FREE? Shelly, that is a business opportunity bleeding out on the sidewalk.');
      } else {
        yield g.say('Route 14 Driver', g.random([
          "Same driver at every stop. Don't ask how. I asked once. Dispatch just said \"that's the 14.\"",
          'Eleven years on this route. You are my first passengers. The previous record was zero, held by everybody.',
          "There's a guy at the stop on 2nd Street who's been waiting for me since 2019. I can't stop for him. If I stop, he'll have nothing left to wait for.",
          'Please keep your shells, tails and quills inside the bus at all times.',
        ]));
      }
      const opts = STOPS.filter(([, sp]) => sp !== here);
      const i = yield g.ask('Route 14 Driver', 'Where to?', [...opts.map(([t]) => t), 'Stay here']);
      if (typeof i !== 'number' || i < 0 || i >= opts.length) return yield g.say('Route 14 Driver', "Suit yourself. I'll be here. Probably. Nobody can say for sure. That's the 14.");
      yield g.say(null, '(The 14 pulls away from the curb at the speed of a rumor.)');
      yield g.warp('city', opts[i][1]);
    };
    const stop = (id, sp, [sx, sy], [dx, dy, ddir], [px, py, pdir]) => {
      P(m, 'sign', sx, sy, { color: '#4a6ab8', face: '#fffbe8' });
      m.check(sx, sy, sign('BUS STOP — ROUTE 14. The schedule just says "SOMETIMES." Below it, in marker: "IT\'S REAL. — A TURTLE."'));
      m.npc(id, dx, dy, { look: busLook, dir: ddir, when: busOn, talk: busDriver(sp) });
      m.spawn(sp, px, py, pdir);
    };
    stop('bus14_w', 'bus14_west', [4, 14], [3, 15, 'down'], [3, 16, 'up']);
    stop('bus14_h', 'bus14_hall', [44, 35], [43, 35, 'up'], [43, 34, 'down']);
    stop('bus14_l', 'bus14_lumen', [82, 54], [83, 54, 'down'], [83, 55, 'up']);

    for (const n of m.npcs) if (CHIMES[n.id] && n.talk) { const base = n.talk, extra = CHIMES[n.id]; n.talk = function* (g) { yield* base(g); yield* extra(g); }; }

    // (city_ch5.js attaches via extendMap('city', ...); cityHooks is kept for anyone who prefers it)
    for (const h of cityHooks) { try { h(m); } catch (e) { console.error('city hook failed', e); } }
  },
  // story: Chapter 4 opens when you first arrive downtown
});

// onEnter is registered via a tiny extension so it runs on every load
import { extendMap } from '../world/map.js';
extendMap('city', m => {
  m.onEnter(function* (g) {
    ensurePip(g);
    if (g.flag('ch3.done') && !g.flag('ch4.started') && !g.flag('ch4.pipTaken') && !g.flag('ch4.done')) yield* ch4Intro(g);
  });
});

// Taco truck shop (Bellwether Square)
import { register, SHOPS } from '../game/data/registry.js';
register(SHOPS, {
  city_truck: { name: 'Street Food', greeting: 'It is not Tuesday. Tacos are available anyway.', items: ['burrito', 'hotdog', 'pizza', 'juice', 'energy'] },
  city_dumplings: { name: 'Dumpling Truck', greeting: 'Six for five! Pork, veggie, or surprise (pork).', items: ['pbj', 'burrito', 'feast', 'momsoup', 'juice', 'coffee'] },
});
