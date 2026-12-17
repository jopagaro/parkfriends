// Epilogue set piece — "The Synergy Signal" (canon: docs/STORY.md, approved by the user).
// Dale's overnight "change-management initiative" has mind-controlled Bellwether into a glassy-eyed,
// chanting, cartoon-censor-bar mob. The party fights through, beats Dale, Fully Aligned, everyone snaps out
// of it (towels), the bunting comes back, and the parade restarts into the existing finale + credits.
// Mayor Johnson (not under the Signal: earplugs) guards the ramp to the float (boss.johnson); after Dale,
// Officer Grumble arrests Johnson, Chief Thorne and Foreman Rex (parade.arrests) and Ashby becomes acting mayor.
// Flag: parade.synergy.cleared. No LGBTQ themes or colours; nudity is censor-bar cartoon only, never kids.
import { extendMap } from '../world/map.js';
import { ENCOUNTERS } from '../game/data/registry.js';
import { P, S, H, K, I, Q, LOOK, villain, bossSpec } from './underground_kit.js';

export const cleared = s => !!s.flag('parade.synergy.cleared');
export const arrested = s => !!s.flag('parade.arrests');
const corrupt = s => !cleared(s);
const MJ = 'Mayor Johnson', GR = 'Officer Grumble', TH = 'Chief Ranger Thorne', ASH = 'Councilwoman Ashby';
export const LUMEN = ['#3a3a4a', '#e8e8f0', '#3a3a4a'];

// ---------------------------------------------------------------- who is where during the incident
// humans not listed here are hidden while the town is "aligned" (animals are immune: they were already naked)
const RESIST = {
  p_bev: { stop: true, line: ['Ranger hat. Wide brim. The hum bounced right off. These hats are regulation for a reason.', 'I\'m setting up a towel station back here for when this is over. Go find whatever\'s making that hum. Follow the chanting. It gets louder. It gets worse.'] },
  p_cart_lemon: { line: ['Shh! Get down! ...Oh. You\'re animals. Animals are fine. It only gets people.', 'I hid behind the cart. Carts are signal-proof. Also lemonade-proof, it turns out. I drank the whole stock. I\'m vibrating.'] },
  p_cart_corn: { line: ['Psst. Down here. Behind the corn.', 'The second the humming started I got behind the cart. Kettle corn is very loud when you eat it. Couldn\'t hear a thing. I\'ve eaten nine bags.'] },
  p_cart_pretzel: { line: ['Oh thank goodness. Something with pants. Well. Fur. Close enough.', 'Mr. Okonkwo from the bakery walked past me eight times saying "per my last email." He has never sent an email. He doesn\'t own a computer. He owns a bread.'] },
  p_cart_snow: { line: ['I climbed in the snow-cone cooler. Cold, but signal-proof. I can\'t feel my legs, which, honestly, is the least strange thing happening today.'] },
  p_fan11: { stop: true, line: ['I had my hearing aid turned off. Didn\'t hear a thing.', 'I looked up from my crossword and the whole town had forgotten its trousers. At my age, you\'ve seen it all. Today I saw it all at once.'] },
  p_pell: { stop: true, line: ['I was asleep. On this bench. I sleep through everything. I slept through 1977.', 'My friend here kept watch. He says it was "a lot."'] },
  p_teacher: { stop: true, line: ['I got Room 4B onto the bus the second the humming started. They\'re fine. They think it\'s a field trip. The bus driver is singing to them.', 'I stayed to make sure nobody sends that man a calendar invite. ...Please go stop him. Whoever he is.'] },
};
// some townsfolk keep the towel on after the incident (nobody talks about it; everybody talks about it)
const TOWELED = new Set(['p_fan2', 'p_fan4', 'p_fan6', 'p_fan9', 'p_fan16', 'p_judge', 'p_couple1', 'p_couple2', 'p_jogger', 'p_oldman', 'p_hoa', 'p_busker', 'p_worker1', 'p_dale']);
const TOWEL_COLORS = ['#f4f2ec', '#f4f0e0', '#f2c230', '#d83a3a', '#3a6ad8'];

let hooked = false;
function wrapNpcs(b) {
  // festive balloons go away while the town is aligned
  for (const p of b.props) if (p.name === 'balloons' && !p.when) p.when = cleared;
  let k = 0;
  for (const n of b.npcs) {
    if (n.synergy || n.kind === 'phone' || n.kind === 'present' || !n.look) continue;
    if (TOWELED.has(n.id)) n.look = { ...n.look, towel: TOWEL_COLORS[k++ % TOWEL_COLORS.length] };
    const r = RESIST[n.id];
    if (r) {
      const orig = n.talk || (n.text ? function* (g) { yield g.say(n.name || null, n.text); } : null);
      const name = n.name || null;
      n.talk = function* (g) {
        if (corrupt(g.state)) { yield g.say(name, r.line); if (r.stop || !orig) return; }
        if (orig) yield* orig(g);
      };
      continue;
    }
    const w0 = n.when;
    n.when = w0 ? (s => cleared(s) && w0(s)) : cleared;
  }
}

// ---------------------------------------------------------------- map dressing
const CHANTS = ['ALIGNMENT.', 'CIRCLE BACK.', 'LET\'S TAKE THIS OFFLINE.', 'PER MY LAST EMAIL.', 'LEVERAGE.', 'MOVE THE NEEDLE.', 'SYNERGY.', 'BANDWIDTH.', 'KEY LEARNINGS.', 'DEEP DIVE.', 'WIN-WIN.', 'QUICK SYNC.', 'BOIL THE OCEAN.', 'PARKING LOT THAT.', 'ACTION ITEM.', 'NET-NET.'];
const ASIDES = [
  [H, 'They\'re just... going in a circle. A very small circle. Like a squirrel who lost an acorn, but sadder.'],
  [K, 'I\'ve seen dogs do that before a nap. This is not before a nap.'],
  [I, 'Sir? Sir. I\'m going to need you to sign this towel waiver. ...He signed it "Q4."'],
  [Q, 'His eyes are all shiny. Like the Rootphone. But nobody\'s home.'],
];
const BASES = ['couple1', 'couple2', 'jogger', 'oldman', 'worker', 'judge', 'hoa', 'busker', 'tuba', 'drummer', 'trumpet', 'vendor', 'oldlady', 'painter', 'candy', 'mime'];
const SYNCED_AT = [[14, 4], [18, 15], [24, 4], [33, 16], [38, 4], [44, 15], [52, 4], [57, 16], [62, 13], [66, 4], [71, 16], [76, 3], [80, 15], [81, 5], [26, 14], [46, 5]];
const FOES = [ // [x, y, encounter]
  [20, 9, 'parade_synced'], [30, 12, 'parade_synced'], [40, 8, 'parade_synced3'], [50, 11, 'parade_synced'],
  [58, 9, 'parade_synced'], [64, 12, 'parade_synced3'], [74, 8, 'parade_synced'], [82, 11, 'parade_synced'],
  [45, 12, 'parade_synced_big'], [68, 9, 'parade_synced_big'],
];
const SNAP = [
  'Why do I have a pie chart. I don\'t have a job. I\'m retired. I\'m SO retired.',
  'I was at brunch. I was at BRUNCH. And then a hum. And then... leverage.',
  'Please don\'t look at me. I\'m going to move to a different town. I\'m going to move to Florida.',
  'I said "circle back" to my own grandmother. She circled back. She\'s still circling. Somebody should go get her.',
  'I\'m never taking this towel off. I\'m wearing it to my daughter\'s wedding. She doesn\'t know yet.',
  'Did I... "loop you in"? I\'m so sorry. I don\'t even work in an office. I\'m a florist.',
  'Thanks. Weird question: where are my pants? ...Weird follow-up: where are EVERYONE\'S pants?',
  'I reply-all\'d the whole parade. With my mouth. I\'m so ashamed.',
  'I was wearing only a lanyard. Like Dale. I have never once wanted to be like Dale.',
  'I scheduled a quick sync with a pigeon. He accepted. He was there before me. He had notes.',
];

export function synergyBuild(m) {
  if (!hooked) { hooked = true; extendMap('parade', wrapNpcs); }   // registered last, so it sees every hook's NPCs

  // "WELCOME TO LUMEN TOWNSHIP" over the west end
  P(m, ['lumen_banner', 'flagpole'], 6, 5, { text: 'LUMEN TWP', color: '#3a3a4a', colors: LUMEN, when: corrupt });
  P(m, ['lumen_banner', 'flagpole'], 6, 14, { text: 'WELCOME', color: '#3a3a4a', colors: LUMEN, when: corrupt });
  m.check(6, 5, function* (g) { yield g.say(null, 'A gray banner with a smiling logo. WELCOME TO LUMEN TOWNSHIP. Underneath, smaller: "Formerly Bellwether. Formerly fun."'); }, { when: corrupt });
  m.check(6, 14, function* (g) { yield g.say(null, 'A gray banner: "BELLWETHER DAY HAS BEEN RESCOPED AS A MANDATORY ALL-HANDS." The smiling logo has too many teeth.'); }, { when: corrupt });

  // the signal float, humming at the east end of the route
  P(m, ['signal_tower', 'float'], 92, 10, { color: '#3a3a4a', label: 'SYNERGY', figure: 'goose', when: corrupt });
  m.light(92, 6, 60, '#8ab0ff');
  m.npc('syn_dale', 92, 9, {
    name: 'Dale, Fully Aligned', synergy: true, dir: 'down', solid: false,
    look: { ...LOOK.dale, nude: true, glassy: true, accent: '#8ab0ff', accentStyle: 'badge' },
    when: corrupt, talk: function* (g) { yield* daleScene(g); },
  });
  m.check(90, 10, function* (g) { yield* daleScene(g); }, { w: 5, when: corrupt });
  m.trigger(89, 1, 1, 18, function* (g) { yield* daleScene(g); }, { when: s => corrupt(s) && !!s.flag('boss.johnson') });

  // the reviewing stand by the float ramp: Mayor Johnson, earplugs in, loving every minute
  P(m, ['counter'], 85, 5, { w: 3, color: '#24305a', top: '#e8e8f0' });
  P(m, ['lumen_banner', 'flagpole'], 84, 4, { text: 'JOHNSON', colors: LUMEN, when: corrupt });
  P(m, ['flagpole'], 84, 4, { colors: ['#3a6ad8', '#f2c230', '#3a6ad8'], when: cleared });
  m.check(85, 5, function* (g) {
    if (corrupt(g.state) && g.flag('boss.johnson')) {
      yield g.say(null, 'The Mayor\'s catering tray. Mostly crumbs now. Two tiny quiches are holding on. The party finishes them. (HP and PP restored.)');
      g.heal && g.heal(); return;
    }
    if (corrupt(g.state)) { yield g.say(null, 'The reviewing stand, draped in Lumen gray. A brass plaque: "FUTURE SITE OF JOHNSON PLAZA." A bowl of Korvac Krisps sits on the rail. Untouched. The Mayor gets catered.'); return; }
    yield g.say(null, 'The reviewing stand. The brass plaque has been unscrewed. Somebody has taped up a paper one: "SITE OF A NICE VIEW OF THE PARADE. THAT\'S IT. THAT\'S THE PLAZA."');
  }, { w: 3 });
  m.npc('johnson_ramp', 88, 10, {
    name: MJ, synergy: true, ...villain('mayor_johnson', LOOK.johnson), dir: 'left',
    when: s => corrupt(s) && !s.flag('boss.johnson'),
    talk: function* (g) { yield* johnsonScene(g); },
  });
  m.trigger(84, 1, 1, 18, function* (g) { yield* johnsonScene(g); }, { when: s => corrupt(s) && !s.flag('boss.johnson') });
  m.npc('johnson_steps', 86, 6, {
    name: MJ, synergy: true, ...villain('mayor_johnson', LOOK.johnson), dir: 'down',
    when: s => !!s.flag('boss.johnson') && !arrested(s),
    talk: function* (g) {
      if (corrupt(g.state)) yield g.say(MJ, 'Don\'t mind me. I\'m waiting for a lawyer. Or a ribbon. Whichever comes first.');
      else yield g.say(MJ, 'Everyone\'s looking at me. Everyone in a towel is looking at me. I\'ve never felt so underdressed.');
    },
  });

  // Korvac's free-sample table on the route (recalled after the arrests)
  P(m, ['korvac_stand'], 18, 3, { when: s => !arrested(s) });
  P(m, ['korvac_crate'], 18, 3, { stack: 2, when: arrested });
  m.check(18, 3, function* (g) {
    if (!arrested(g.state)) { yield g.say(null, 'A free-sample table: KORVAC KRISPS — "Just Go Along With It." The bowl is empty. A sign says "TAKE AS MANY AS YOU LIKE. YOU WILL LIKE MANY."'); return; }
    yield g.say(null, 'Crates stamped KORVAC FOODS — VOLUNTARY RECALL. A sign: "Please return all bags. Do not just go along with it." Somebody has drawn a duck on it.');
  });
  for (const [x, y, f] of [[12, 10, 0], [33, 9, 1], [54, 11, 0], [71, 8, 1], [79, 12, 0]]) P(m, ['korvac_bag'], x, y, { flip: !!f, solid: false, when: corrupt });

  // after the Signal: Grumble (day off) has the paperwork; Bev has the Chief; Meatloaf has opinions again
  m.npc('arr_grumble', 85, 10, {
    name: GR, synergy: true, look: LOOK.grumble, dir: 'right', when: s => cleared(s) && !arrested(s),
    talk: function* (g) { yield* arrestScene(g); },
  });
  m.npc('arr_bev', 86, 12, { name: 'Ranger Bev', synergy: true, look: LOOK.bev, dir: 'right', when: s => cleared(s) && !arrested(s), talk: function* (g) { yield* arrestScene(g); } });
  m.npc('arr_thorne', 87, 12, { name: TH, synergy: true, ...villain('chief_thorne', LOOK.thorne, 'thorne'), dir: 'left', when: s => cleared(s) && !arrested(s), talk: function* (g) { yield* arrestScene(g); } });
  m.npc('arr_meatloaf', 85, 13, { name: 'Meatloaf', synergy: true, critter: 'meatloaf', dir: 'right', when: s => cleared(s) && !arrested(s), talk: function* (g) { yield* arrestScene(g); } });
  m.trigger(88, 1, 1, 18, function* (g) { yield* arrestScene(g); }, { when: s => cleared(s) && !arrested(s) });

  // the aligned crowd: walking in very small circles, chanting
  SYNCED_AT.forEach(([x, y], k) => {
    const base = LOOK[BASES[k % BASES.length]];
    m.npc(`syn_citizen${k}`, x, y, {
      name: 'Synced Citizen', synergy: true, wander: 1, dir: k % 2 ? 'left' : 'right',
      look: { ...base, nude: true, glassy: true, kid: false },
      when: corrupt,
      talk: function* (g) {
        yield g.say('Synced Citizen', [CHANTS[k % CHANTS.length], CHANTS[(k + 5) % CHANTS.length]]);
        if (k % 4 === 0) { const [who, line] = ASIDES[(k / 4) % ASIDES.length]; yield g.say(who, line); }
      },
    });
  });

  // aligned citizens on the road (visible foes); each one calmed leaves a mortified, towelled neighbour behind
  FOES.forEach(([x, y, enc], k) => {
    const flag = `parade.syn${k}`;
    const encounter = ENCOUNTERS[enc] ? enc : undefined;
    m.enemy(encounter ? (enc === 'parade_synced_big' ? 'synced_big' : 'synced') : 'intern', x, y, { encounter, once: flag, wander: 3, when: corrupt });
    const base = LOOK[BASES[(k + 3) % BASES.length]];
    m.npc(`syn_snap${k}`, x, y, {
      name: 'Embarrassed Citizen', synergy: true, solid: false, dir: 'down',
      look: { ...base, towel: TOWEL_COLORS[k % TOWEL_COLORS.length] },
      when: s => !!s.flag(flag) && corrupt(s),
      talk: function* (g) { yield g.say('Embarrassed Citizen', SNAP[k % SNAP.length]); },
    });
    // the instant payoff: right after the win, the calmed citizen snaps out of it (fires once, anywhere on the route)
    m.trigger(0, 0, 128, 20, function* (g) {
      yield g.wait(0.25);
      g.emote && g.emote(`syn_snap${k}`, '!');
      yield g.say('Embarrassed Citizen', ['...' + SNAP[k % SNAP.length]]);
      yield g.say(null, 'Somebody hands them a towel. They accept it like a medal.');
    }, { once: `${flag}.seen`, when: s => !!s.flag(flag) && corrupt(s) });
  });

  // after: Bev's towel station by the west entrance
  P(m, ['counter'], 5, 13, { w: 2, color: '#f4f0e0', when: cleared });
  P(m, ['crate'], 8, 13, { stack: 2, when: cleared });
  m.check(5, 13, function* (g) {
    yield g.say(null, 'TOWEL STATION — PARKS DEPT. A hand-lettered sign: "TAKE ONE. TAKE TWO. NO QUESTIONS. WE ARE ALL MOVING ON." Somebody has added: "MR. PELL, SIX IS ENOUGH."');
  }, { w: 2, when: cleared });
}

// ---------------------------------------------------------------- scenes
export function* synergyArrive(g) {
  yield g.say(null, 'The Bellwether Day Parade should be the loudest day of the year.');
  yield g.say(null, 'It is very, very quiet.');
  yield g.say(null, 'Somewhere up the route, something hums. Not the park\'s hum. A thinner one. Like a phone charger that wants something.');
  yield g.say(null, 'And under it, chanting. "ALIGNMENT." "CIRCLE BACK." "ALIGNMENT."');
  yield g.say(H, 'Why is everybody NAKED?!');
  yield g.say(K, 'Hazel. We\'re all naked. We\'re animals.');
  yield g.say(H, '...Oh, thank goodness. Wait. Are WE— no. Fur. We have fur. Okay. Okay okay.');
  yield g.say(I, 'Business opportunity. Towels. Huge markup. Nobody look at me, I\'m doing math.');
  yield g.say(Q, 'The park says "ow." This one says... "per my last email."');
  yield g.say(S, '...Somebody did this to them.');
  yield g.say(null, 'The bunting is gone. In its place, all the way down the route: gray banners with a smiling logo. WELCOME TO LUMEN TOWNSHIP.');
  yield g.objective('Bellwether has been "aligned." Follow the hum east along the parade route and find its source.');
}

export function* johnsonScene(g) {
  if (cleared(g.state) || g.flag('boss.johnson')) return;
  yield g.say(null, 'Beside the ramp up to the signal float there is a reviewing stand, draped in gray. In front of it, in a navy suit, a red sash and a gold medal, a man with a silver pompadour is applauding the mob.');
  yield g.say(null, 'He has two orange earplugs in. He is smiling the way a ribbon gets cut.');
  yield g.say(MJ, 'WELCOME! Mayor Johnson! Welcome to Bellwether! Sorry! EARPLUGS! I\'M WEARING EARPLUGS!');
  yield g.say(MJ, 'Look at them. Not one complaint. Not one public comment. Nobody has asked to see the budget since six this morning.');
  yield g.say(MJ, 'Finally. A town that agrees with me.');
  yield g.say(K, 'You\'re not even under it. You\'re just... enjoying it.');
  yield g.say(MJ, 'WHAT?');
  yield g.say(K, 'YOU\'RE JUST ENJOYING IT.');
  yield g.say(MJ, 'I AM! Thank you! Earplugs, and I never eat the free samples. I\'m the Mayor. I get catered.');
  yield g.say(I, 'Tuesday night. The ranger station. You, the Chief and Rex, shaking hands over forty crates of chips. I was in the vending machine. I sneezed.');
  yield g.say(MJ, 'I don\'t recall a sneeze. I recall a very productive meeting.');
  yield g.say(H, 'You signed the rezoning BEFORE the "safety review" even happened! Officer Grumble noticed the DATES!');
  yield g.say(MJ, 'Dates are a formality. Ribbons are forever.');
  yield g.say(MJ, 'Bellwether Heights. Four hundred units. A penthouse. And a plaza. Johnson Plaza. With a fountain. Of me.');
  yield g.say(Q, '...The fountains always crack.');
  yield g.say(MJ, 'Mine won\'t. It\'s bronze. Anyway! The ramp is closed. The Signal stays on until the zoning is final, and I\'ve put the paperwork somewhere very clever.');
  yield g.say(S, '...Mr. Mayor.');
  yield g.say(MJ, 'WHAT?');
  yield g.say(S, '...Take out your earplugs.');
  yield g.say(MJ, 'Absolutely not. I\'ve heard this town. ...Let\'s cut this ribbon.');
  const r = yield g.battle(bossSpec('mayor_johnson', 'parade_synced_big'), { canRun: false, music: 'boss' });
  if (r !== 'win') return;
  g.set('boss.johnson');
  yield g.say(null, 'The Mayor sits down hard on the steps of his reviewing stand. One earplug pops out. Then the other.');
  yield g.say(null, 'For the first time all morning, Mayor Johnson can hear his town. "ALIGNMENT." "CIRCLE BACK." "ALIGNMENT."');
  yield g.say(MJ, '...It sounds a lot worse without the earplugs.');
  yield g.say(K, 'It always did, pal.');
  yield g.say(null, 'Behind the rail of the reviewing stand: a catering tray. Finger sandwiches, fruit, tiny quiches, a pitcher of lemonade. Untouched. The Mayor gets catered.');
  yield g.say(I, 'He did say he gets catered. ...Team. We\'ve been catered.');
  g.heal && g.heal();
  yield g.say(null, 'The party eats the Mayor\'s lunch. (HP and PP restored.)');
  yield g.objective('The ramp is clear. Get up on the signal float and switch off the Synergy Signal.');
}

export function* daleScene(g) {
  if (cleared(g.state)) return;
  if (!g.flag('boss.johnson')) { yield* johnsonScene(g); return; }
  yield g.say(null, 'A parade float, gray and chrome, with a radio tower bolted to the deck. The tower hums. On top, gripping the railing like a podium: Dale.');
  yield g.say(null, 'He is wearing a lanyard. Just the lanyard. A small black bar of pure decency hovers wherever it\'s needed.');
  yield g.say('Dale, Fully Aligned', 'Ah. The stakeholders.');
  yield g.say('Dale, Fully Aligned', 'Victor went soft. Victor started "listening." Somebody had to drive this initiative to completion. So I ran a little change management overnight.');
  yield g.say('Dale, Fully Aligned', 'Bellwether has been operating in silos for a hundred years. Today we break the silos. And the pants.');
  yield g.say(K, 'Why the PANTS, Dale?');
  yield g.say('Dale, Fully Aligned', 'Pants are a silo, Spike.');
  yield g.say(H, 'That is not— that is NOT what a silo is.');
  yield g.say('Dale, Fully Aligned', 'Look at them. Fully aligned. No friction. No hum but MY hum. Isn\'t it beautiful?');
  yield g.say(Q, 'They look cold.');
  yield g.say('Dale, Fully Aligned', '...They look ALIGNED.');
  yield g.say(S, '...Dale.');
  yield g.say('Dale, Fully Aligned', 'Yes?');
  yield g.say(S, '...Are you cold?');
  yield g.say('Dale, Fully Aligned', '...A little. LET\'S TAKE THIS OFFLINE.');
  const enc = ENCOUNTERS.parade_aligned_dale ? 'parade_aligned_dale' : 'dale';
  const r = yield g.battle(enc, { canRun: false, music: 'boss' });
  if (r !== 'win') return;
  yield* snapOut(g);
}

function* snapOut(g) {
  g.set('parade.synergy.cleared');
  g.music && g.music('none');
  yield g.flash && g.flash('#ffffff');
  yield g.say(null, 'The tower on the float coughs, sparks, and plays a sad little descending chime, like a laptop running out of battery. The hum stops. All along the route, everybody freezes mid-chant.');
  yield g.say('Citizen', '...Why am I holding a quarterly report.');
  yield g.say('Another Citizen', '...Why am I NAKED.');
  yield g.say('Everyone', 'WHY IS EVERYONE NAKED?!');
  yield g.say('Ranger Bev', 'TOWEL STATION! WEST END! FORM AN ORDERLY LINE! DON\'T RUN! ...OKAY, RUN!');
  yield g.say(null, 'Four hundred people sprint for the towels at once. It is the fastest anyone in Bellwether has ever moved.');
  yield g.say(H, 'See? THIS is why squirrels don\'t wear clothes. You can\'t lose them.');
  yield g.say(K, 'That is not the lesson, Hazel.');
  yield g.say(null, 'Footsteps. A gray suit, sprinting, holding a towel out at arm\'s length.');
  yield g.say('Victor Lumen', 'Dale. DALE. We talked about this.');
  yield g.say(null, 'Victor drapes the towel over Dale\'s shoulders. Dale looks down. Dale looks up. Dale looks at the entire town of Bellwether looking at Dale.');
  yield g.say('Dale', 'Victor. The town was operating in silos. I just wanted everyone... aligned.');
  yield g.say('Victor Lumen', 'They WERE aligned, Dale. They were aligned on having a parade.');
  yield g.say('Dale', '...Could we schedule a quick sync about what just happened?');
  yield g.say('Victor Lumen', 'No.');
  yield g.say('Dale', '...A slow sync?');
  yield g.say('Victor Lumen', 'Put your towel on properly, Dale.');
  yield g.say(I, 'Shelly. Full disclosure. I sold eleven towels during that fight. I\'m donating the money. To towels.');
  yield g.say(Q, '...It\'s quiet now. The good kind.');
  yield g.say(S, '...Yes.');
  yield g.fade('out', 0.9);
  const ow = g.game?.overworld;
  yield g.warp('parade', 90, 12, 'left');           // rebuild: bunting back, crowd back, foes gone
  if (ow?.map) ow.map.tint = null;
  yield g.fade('in', 0.9);
  yield g.say(null, 'Ten minutes later. Everybody in Bellwether is wearing a towel, or two, or, in Mr. Pell\'s case, six. (He slept through the whole thing. He just likes towels.) Nobody talks about it. Everybody talks about it.');
  yield g.say(null, 'The gray banners are coming down. The bunting was under them the whole time. Over Lumen\'s groundbreaking sign, somebody has taped a note: "RESCHEDULED: NEVER. COME TO THE PARADE INSTEAD."');
  yield g.say(null, 'By the reviewing stand, a man in a Hawaiian shirt is waving a very thick manila folder at you.');
  yield g.objective('Officer Grumble is waving you over to the reviewing stand.');
}

// Grumble (day off) arrests the three conspirators; Ashby takes over (pacing: one beat, after the player walks over)
export function* arrestScene(g) {
  if (!cleared(g.state) || arrested(g.state)) return;
  yield g.say(null, 'Officer Grumble, in a Hawaiian shirt, with a hot dog in one hand and a manila folder as thick as a phone book in the other.');
  yield g.say(GR, 'I\'m not on duty. I want that clear. Day off. ...I brought the paperwork anyway. I always bring the paperwork.');
  yield g.say(GR, 'One rezoning order, dated before the safety review. Shipping slips, courtesy of the raccoons. One clipboard, three jobs. And one hamster, who was in a vending machine at the time.');
  if (g.flag('conspiracy.lab')) yield g.say(GR, 'Plus one batch log and one jar of orange powder, from a lab under the Chief Ranger\'s garage. The chemist is already in a cell. He was very agreeable about it.');
  yield g.say(I, 'I sneezed. It was a very important sneeze.');
  yield g.say(GR, 'Mayor Johnson. You\'re under arrest. Fraud, conspiracy, and putting something in the chips.');
  yield g.say(MJ, 'Can I at least cut a ribbon on the way out? There\'s one right there. It\'s a very good ribbon.');
  yield g.say(GR, 'No.');
  yield g.say(null, 'Ranger Bev has Chief Ranger Thorne by the elbow. He has grass on his knees. She found him an hour ago, sitting by the pond, watching the ducks.');
  yield g.say(TH, 'There\'s a pond. Did you know there\'s a pond? Eleven years I\'ve run this park. Nobody told me about the pond.');
  yield g.say(GR, 'Chief Ranger Thorne. Same charges. Plus the hamster thing.');
  yield g.say('Ranger Bev', 'I\'ll take the hat, Chief. ...And I\'m taking Meatloaf. He\'s been eating Korvac Krisps out of your recycling. He agrees with everything. It\'s not healthy for a basset hound.');
  yield g.say(null, 'Meatloaf the basset hound leans on Bev\'s leg and sighs. It is the first opinion he has had in weeks.');
  yield g.say(null, 'Foreman Rex is asleep in his lawn chair. Officer Grumble reads him his rights. Rex says "...fair" without waking up.');
  yield g.say(GR, 'Rex. Three hundred hours of community service. Bellwether Garden Club. Starting today. They need help with the float.');
  yield g.say(null, 'Officer Grumble makes one phone call. Within the hour, Korvac Foods recalls every bag of Korvac Krisps ever made. The recall notice says "Just Go Along With It." For once, everybody does.');
  yield g.say(null, 'Somebody in a towel taps the microphone on the reviewing stand. Councilwoman Ashby, with a crossword under one arm.');
  yield g.say(ASH, 'Hello. I checked the town charter. Twice. With the mayor in custody, I\'m next. So I\'m Acting Mayor. I had a crossword going.');
  yield g.say('Acting Mayor Ashby', 'I\'ll say a few words at the bandstand. ...And let\'s never put this morning in the minutes.');
  yield g.say('Mayor Trashley', 'Too late! It\'s in the minutes! It\'s ALL of the minutes!');
  yield g.fade('out', 0.5);
  g.set('parade.arrests');
  yield g.fade('in', 0.5);
  g.music && g.music('parade');
  yield g.say(H, 'Everybody showed up. EVERYBODY. In towels, but they showed up!');
  yield g.say(K, 'Even the vending machine. It\'s the only one here who didn\'t need a towel. It\'s being very smug about it.');
  yield g.say(Q, '...Shelly?');
  yield g.say(S, 'Yes, Quack?');
  yield g.say(Q, 'Nothing. I just like saying your name. Out loud. With everybody here.');
  if (g.has && g.has('under_buttons')) yield g.say(Q, 'Oh! And Shelly. Mr. Buttons. Professor Plumb is by the arch.');
  yield g.objective('Enjoy the parade. Talk to everyone. Head to the bandstand at the east end when you\'re ready.');
}

// on every entry while the town is aligned: cold light + the wrong hum
export function* synergyAmbience(g) {
  if (cleared(g.state)) return;
  const ow = g.game?.overworld;
  if (ow?.map) ow.map.tint = 'rgba(70,80,120,0.32)';
  g.music && g.music('mystery'); g.music && g.music('danger');
}
